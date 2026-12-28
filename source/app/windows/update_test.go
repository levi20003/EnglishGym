package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
)

func TestUpdate(t *testing.T) {
	version = "7.0.0"
	k, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	other, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	der, _ := x509.MarshalPKIXPublicKey(&k.PublicKey)
	setup := []byte("a new installer")
	list := func(v string, by *ecdsa.PrivateKey, file string) []byte {
		h := sha256.Sum256(setup)
		p, _ := json.Marshal(map[string]any{"version": v, "notes": map[string]any{"hu": []string{"Új"}}, "windows": map[string]any{"file": file, "size": len(setup), "sha256": hex.EncodeToString(h[:])}})
		d := sha256.Sum256(p)
		s, _ := ecdsa.SignASN1(rand.Reader, by, d[:])
		b, _ := json.Marshal(map[string][]byte{"payload": p, "sig": s})
		return b
	}
	var manifest, served []byte
	loads := 0
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/x/update.json":
			_, _ = w.Write(manifest)
		case "/x/new.exe":
			loads++
			_, _ = w.Write(served)
		default:
			http.NotFound(w, r)
		}
	}))
	make := func() *updater {
		return &updater{url: srv.URL + "/x/update.json", key: base64.StdEncoding.EncodeToString(der), dir: t.TempDir(), client: srv.Client()}
	}
	for _, c := range []struct {
		name, want   string
		list, served []byte
	}{
		{"newer", "ready", list("7.0.1", k, "new.exe"), setup},
		{"newer minor above 9", "ready", list("7.10.0", k, "new.exe"), setup},
		{"same", "none", list("7.0.0", k, "new.exe"), setup},
		{"older", "none", list("6.9.9", k, "new.exe"), setup},
		{"signed by someone else", "bad", list("7.0.1", other, "new.exe"), setup},
		{"changed installer", "bad", list("7.0.1", k, "new.exe"), []byte("a bad installer")},
		{"cut off installer", "bad", list("7.0.1", k, "new.exe"), setup[:5]},
		{"path in the name", "bad", list("7.0.1", k, "../new.exe"), setup},
		{"missing installer", "offline", list("7.0.1", k, "none.exe"), setup},
		{"not a list", "bad", []byte("<html>"), setup},
	} {
		manifest, served = c.list, c.served
		u := make()
		if f := u.check(); f.State != c.want {
			t.Errorf("%s: %s, want %s", c.name, f.State, c.want)
		}
		if p, err := u.prepare("{}"); (err == nil) != (c.want == "ready") {
			t.Errorf("%s: installer %q %v", c.name, p, err)
		}
	}
	manifest, served, loads = list("7.0.1", k, "new.exe"), setup, 0
	u := make()
	u.check()
	u.check()
	if loads != 1 {
		t.Errorf("downloaded %d times", loads)
	}
	if _, err := u.prepare(`{"x":"ő"}`); err != nil || u.copy() != `{"x":"ő"}` {
		t.Error("the copy of the progress is not kept")
	}
	u.dropCopy()
	if u.copy() != "" {
		t.Error("the copy is still there")
	}
	_ = os.WriteFile(u.setup, []byte("swapped"), 0o600)
	if _, err := u.prepare("{}"); err == nil {
		t.Error("a file swapped after the check was accepted")
	}
	srv.Close()
	if f := make().check(); f.State != "offline" {
		t.Error("no connection: " + f.State)
	}
	if f := (&updater{}).check(); f.State != "off" {
		t.Error("no address: " + f.State)
	}
}
