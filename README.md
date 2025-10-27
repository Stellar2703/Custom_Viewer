# IT infra PDF viewer

This is a minimal PDF viewer intended for kiosk-mode browsers. It renders PDFs to canvas using PDF.js and takes steps to prevent users from copying text or downloading files.

Features
- Renders PDF pages to canvas (no text layer, so text is not selectable)
- Disables right-click, selection, drag, and common keyboard shortcuts (Ctrl+C, Ctrl+S, Ctrl+P, F12)

How to use

1. Put your PDFs in the `pdfs` folder (create it) named like `sample.pdf` and load by id `sample`.
2. Install dependencies and start server:

   npm install
   npm start

3. Open in your kiosk browser at `http://localhost:3000` and enter the PDF id.

Network access
- To access from other machines on the network, use `http://YOUR_SERVER_IP:3000`
- Find your server IP with: `ipconfig` (Windows) or `hostname -I` (Linux)
- Example: if server IP is 192.168.1.100, kiosks access via `http://192.168.1.100:3000`

Windows kiosk tips
- Use Chrome/Edge in kiosk mode locally: 
  `"C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe" --kiosk --app=http://localhost:3000`
- For network kiosks, replace localhost with server IP:
  `"C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe" --kiosk --app=http://192.168.1.100:3000`

Limitations and notes
- This prevents casual copying and downloading but cannot stop determined users from taking a photo of the screen or using OS-level screen capture.
- Browser caching or devtools could still expose the PDF; run in a locked-down kiosk environment and disable devtools for best results.
