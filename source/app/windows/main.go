//go:build windows

// English Gym for Windows: one window around the same app, using the WebView2 runtime that ships with Windows.
package main

import (
	"embed"
	"encoding/json"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
	"github.com/jchv/go-webview2/webviewloader"
	"golang.org/x/sys/windows"
)

//go:embed all:dist
var files embed.FS

// The address must never change: the browser engine keeps saved progress per address.
const addr = "127.0.0.1:47831"

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	dwmapi   = windows.NewLazySystemDLL("dwmapi.dll")
	msgBox   = user32.NewProc("MessageBoxW")
	setFront = user32.NewProc("SetForegroundWindow")
	showWin  = user32.NewProc("ShowWindow")
	isIconic = user32.NewProc("IsIconic")
	dwmSet   = dwmapi.NewProc("DwmSetWindowAttribute")
)

func ask(text string, flags uintptr) uintptr {
	t, _ := windows.UTF16PtrFromString(text)
	c, _ := windows.UTF16PtrFromString("English Gym")
	r, _, _ := msgBox.Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), flags)
	return r
}

// openBrowser accepts web addresses only, so the page can never start a program.
func openBrowser(s string) {
	u, err := url.Parse(s)
	if err != nil || (u.Scheme != "https" && !(u.Scheme == "http" && u.Hostname() == "127.0.0.1")) {
		return
	}
	verb, _ := windows.UTF16PtrFromString("open")
	target, err := windows.UTF16PtrFromString(u.String())
	if err == nil {
		_ = windows.ShellExecute(0, verb, target, nil, nil, windows.SW_SHOWNORMAL)
	}
}

const donePage = `<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>English Gym</title><style>:root{color-scheme:light dark}body{font:17px/1.5 "Segoe UI",sans-serif;max-width:420px;margin:20vh auto;padding:0 20px;text-align:center}</style><h1>Vissza az English Gymhez</h1><p>Bezárhatod ezt a lapot, és folytathatod az alkalmazásban.</p></html>`

func main() {
	var w webview2.WebView
	ready := make(chan struct{})
	front := func() {
		select {
		case <-ready:
		default:
			return
		}
		w.Dispatch(func() {
			h := uintptr(w.Window())
			if r, _, _ := isIconic.Call(h); r != 0 {
				showWin.Call(h, 9)
			}
			setFront.Call(h)
		})
	}

	ln, err := net.Listen("tcp", addr)
	if err != nil {
		// Already running: show that window instead.
		c := http.Client{Timeout: 2 * time.Second}
		if r, e := c.Get("http://" + addr + "/__englishgym/show"); e == nil {
			r.Body.Close()
			if r.Header.Get("X-English-Gym") == "1" {
				return
			}
		}
		ask("Egy másik program használja azt a kapcsolatot, amelyre az English Gymnek szüksége van (47831-es port). Zárd be, vagy indítsd újra a Windowst, majd nyisd meg újra az English Gymet.\n\nA haladásod biztonságban van.", 0x30)
		return
	}

	// Windows takes these from the registry, where other programs sometimes change them.
	for ext, t := range map[string]string{".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png"} {
		_ = mime.AddExtensionType(ext, t)
	}
	dist, _ := fs.Sub(files, "dist")
	static := http.FileServer(http.FS(dist))
	mux := http.NewServeMux()
	mux.HandleFunc("/__englishgym/show", func(rw http.ResponseWriter, r *http.Request) {
		rw.Header().Set("X-English-Gym", "1")
		front()
	})
	mux.HandleFunc("/auth/callback", func(rw http.ResponseWriter, r *http.Request) {
		rw.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = rw.Write([]byte(donePage))
		select {
		case <-ready:
		default:
			return
		}
		js, _ := json.Marshal("http://" + addr + r.URL.RequestURI())
		w.Dispatch(func() { w.Eval("window.egAuthBack&&window.egAuthBack(" + string(js) + ")") })
		front()
	})
	mux.HandleFunc("/", func(rw http.ResponseWriter, r *http.Request) {
		rw.Header().Set("Cache-Control", "no-cache")
		static.ServeHTTP(rw, r)
	})
	srv := &http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		// Only this address, so no website can reach the app under another name or show it in a frame.
		if r.Host != addr || (r.Method != http.MethodGet && r.Method != http.MethodHead) {
			http.Error(rw, "not found", http.StatusNotFound)
			return
		}
		rw.Header().Set("X-Frame-Options", "DENY")
		rw.Header().Set("X-Content-Type-Options", "nosniff")
		rw.Header().Set("Referrer-Policy", "no-referrer")
		mux.ServeHTTP(rw, r)
	})}
	go func() { _ = srv.Serve(ln) }()

	if v, err := webviewloader.GetInstalledVersion(); err != nil || v == "" {
		if ask("Az English Gymhez a Microsoft Edge WebView2 kell, amely hiányzik erről a gépről. Ingyenes, és a Microsofttól származik.\n\nMegnyitod most a letöltési oldalt?", 0x24) == 6 {
			openBrowser("https://developer.microsoft.com/microsoft-edge/webview2/consumer/")
		}
		return
	}
	base, err := os.UserCacheDir() // %LocalAppData%
	if err != nil {
		base = os.TempDir()
	}
	w = webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus:     true,
		DataPath:      filepath.Join(base, "EnglishGym", "data"),
		WindowOptions: webview2.WindowOptions{Title: "English Gym", Width: 1100, Height: 820, IconId: 1, Center: true},
	})
	if w == nil {
		ask("Nem sikerült megnyitni az ablakot. Indítsd újra a Windowst, és próbáld újra. A haladásod biztonságban van.", 0x10)
		return
	}
	defer w.Destroy()
	w.SetSize(400, 560, webview2.HintMin)
	_ = w.Bind("egOpen", openBrowser)
	up := newUpdater(files, filepath.Join(base, "EnglishGym"))
	tell := func(f found) {
		js, _ := json.Marshal(f)
		w.Dispatch(func() { w.Eval("window.egEvent&&window.egEvent('update'," + string(js) + ")") })
	}
	_ = w.Bind("egUpdateCheck", func() { go func() { tell(up.check()) }() })
	_ = w.Bind("egUpdateInstall", func(copy string) {
		go func() {
			setup, err := up.prepare(copy)
			if err == nil {
				cmd := exec.Command(setup, "/S", "/UPDATE") // it waits until this window has closed, then opens the new version
				if err = cmd.Start(); err == nil {
					_ = cmd.Process.Release()
					w.Dispatch(w.Destroy) // the same way as the window's own X, so the browser engine finishes saving
					return
				}
			}
			tell(found{State: "failed"})
		}()
	})
	_ = w.Bind("egCopy", up.copy)
	_ = w.Bind("egDropCopy", up.dropCopy)
	_ = w.Bind("egDark", func(dark bool) {
		var v int32
		if dark {
			v = 1
		}
		w.Dispatch(func() { // title bar colour, Windows 10 20H1 and newer
			if dwmSet.Find() == nil {
				_, _, _ = syscall.SyscallN(dwmSet.Addr(), uintptr(w.Window()), 20, uintptr(unsafe.Pointer(&v)), 4)
			}
		})
	})
	w.Navigate("http://" + addr + "/")
	close(ready)
	w.Run()
}
