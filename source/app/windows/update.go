package main

import (
	"crypto/ecdsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Set by build.sh from app/VERSION.
var version = "0.0.0"

const maxDownload = 100 << 20

var fileName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]*$`)

// found is what the page hears about a check: none, ready, offline, bad, failed or off.
type found struct {
	State   string `json:"state"`
	Version string `json:"version,omitempty"`
	Notes   string `json:"notes,omitempty"`
}

type release struct {
	Version string          `json:"version"`
	Notes   json.RawMessage `json:"notes"`
	Windows *struct {
		File   string `json:"file"`
		Size   int64  `json:"size"`
		Sha256 string `json:"sha256"`
	} `json:"windows"`
}

// updater finds a newer version and downloads its installer. The version list must be signed with our update key,
// and the download must match the size and fingerprint in it, so a changed file on the way or on the server is refused.
type updater struct {
	mu       sync.Mutex
	url, key string
	dir      string
	client   *http.Client
	setup    string // a checked installer, ready to run
	size     int64
	sha      string
}

func newUpdater(files fs.FS, dir string) *updater {
	var src struct{ URL, Key string }
	if b, err := fs.ReadFile(files, "dist/update-source.json"); err == nil {
		_ = json.Unmarshal(b, &src)
	}
	return &updater{url: src.URL, key: src.Key, dir: dir, client: &http.Client{Timeout: 5 * time.Minute, CheckRedirect: func(r *http.Request, via []*http.Request) error {
		if r.URL.Scheme != "https" || len(via) > 5 {
			return errors.New("redirect refused")
		}
		return nil
	}}}
}

func code(v string) (int, error) {
	p := strings.Split(v, ".")
	if len(p) != 3 {
		return 0, fmt.Errorf("version %q", v)
	}
	n := 0
	for _, x := range p {
		i, err := strconv.Atoi(x)
		if err != nil || i < 0 {
			return 0, fmt.Errorf("version %q", v)
		}
		n = n*100 + i
	}
	return n, nil
}

func openSigned(envelope []byte, key string) (*release, error) {
	var e struct{ Payload, Sig []byte }
	if err := json.Unmarshal(envelope, &e); err != nil {
		return nil, err
	}
	der, err := base64.StdEncoding.DecodeString(key)
	if err != nil {
		return nil, err
	}
	k, err := x509.ParsePKIXPublicKey(der)
	if err != nil {
		return nil, err
	}
	pub, ok := k.(*ecdsa.PublicKey)
	h := sha256.Sum256(e.Payload)
	if !ok || !ecdsa.VerifyASN1(pub, h[:], e.Sig) {
		return nil, errors.New("wrong signature")
	}
	r := &release{}
	return r, json.Unmarshal(e.Payload, r)
}

func (u *updater) get(address string) (io.ReadCloser, error) {
	r, err := u.client.Get(address)
	if err != nil {
		return nil, err
	}
	if r.StatusCode != http.StatusOK {
		r.Body.Close()
		return nil, errors.New(r.Status)
	}
	return r.Body, nil
}

func (u *updater) check() found {
	u.mu.Lock()
	defer u.mu.Unlock()
	base, err := url.Parse(u.url)
	if u.url == "" || err != nil || base.Scheme != "https" {
		return found{State: "off"}
	}
	body, err := u.get(u.url)
	if err != nil {
		return found{State: "offline"}
	}
	b, err := io.ReadAll(io.LimitReader(body, 200000))
	body.Close()
	if err != nil {
		return found{State: "offline"}
	}
	r, err := openSigned(b, u.key)
	if err != nil {
		return found{State: "bad"}
	}
	have, err1 := code(version)
	next, err2 := code(r.Version)
	if err1 != nil || err2 != nil {
		return found{State: "bad"}
	}
	folder := filepath.Join(u.dir, "update")
	if r.Windows == nil || next <= have {
		_ = os.RemoveAll(folder)
		return found{State: "none", Version: r.Version}
	}
	w := r.Windows
	if !fileName.MatchString(w.File) || !strings.HasSuffix(w.File, ".exe") || w.Size <= 0 || w.Size > maxDownload {
		return found{State: "bad"}
	}
	to := filepath.Join(folder, w.File)
	if !matches(to, w.Size, w.Sha256) {
		ref, _ := url.Parse(w.File)
		if err := u.download(base.ResolveReference(ref).String(), to, w.Size); err != nil {
			_ = os.Remove(to)
			return found{State: "offline"}
		}
		if !matches(to, w.Size, w.Sha256) {
			_ = os.Remove(to)
			return found{State: "bad"}
		}
	}
	u.setup, u.size, u.sha = to, w.Size, w.Sha256
	return found{State: "ready", Version: r.Version, Notes: string(r.Notes)}
}

func (u *updater) download(from, to string, size int64) error {
	if err := os.MkdirAll(filepath.Dir(to), 0o700); err != nil {
		return err
	}
	body, err := u.get(from)
	if err != nil {
		return err
	}
	defer body.Close()
	f, err := os.Create(to)
	if err != nil {
		return err
	}
	_, err = io.Copy(f, io.LimitReader(body, size+1))
	if e := f.Close(); err == nil {
		err = e
	}
	return err
}

func matches(name string, size int64, sha string) bool {
	f, err := os.Open(name)
	if err != nil {
		return false
	}
	defer f.Close()
	h := sha256.New()
	n, err := io.Copy(h, f)
	return err == nil && n == size && hex.EncodeToString(h.Sum(nil)) == sha
}

func (u *updater) copyFile() string { return filepath.Join(u.dir, "before-update.json") }

// prepare keeps a copy of the progress first and then returns the checked installer. No copy, no update.
func (u *updater) prepare(progress string) (string, error) {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.setup == "" || !matches(u.setup, u.size, u.sha) {
		return "", errors.New("no checked installer")
	}
	f, err := os.Create(u.copyFile())
	if err != nil {
		return "", err
	}
	_, err = f.WriteString(progress)
	if e := f.Sync(); err == nil {
		err = e
	}
	if e := f.Close(); err == nil {
		err = e
	}
	return u.setup, err
}

func (u *updater) copy() string {
	b, _ := os.ReadFile(u.copyFile())
	return string(b)
}

func (u *updater) dropCopy() { _ = os.Remove(u.copyFile()) }
