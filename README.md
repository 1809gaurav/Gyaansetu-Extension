<div align="center">

<img src="docs/banner.svg" alt="Gyaansetu: accessible learning for every student" width="100%">

![Chrome-Extension](https://img.shields.io/badge/Chrome-Extension-215A40?style=for-the-badge&labelColor=1B3A2B) ![Voice-Hindi_and_English](https://img.shields.io/badge/Voice-Hindi_and_English-9A8A63?style=for-the-badge&labelColor=1B3A2B) ![Hosted_on-Render](https://img.shields.io/badge/Hosted_on-Render-215A40?style=for-the-badge&labelColor=1B3A2B)

[**Live website**](https://gyaansetu-dnfe.onrender.com) · [**Download extension**](https://gyaansetu-dnfe.onrender.com/download) · [**Create account**](https://gyaansetu-dnfe.onrender.com/signup)

</div>

<img src="docs/divider.svg" alt="" width="100%">

## ✨ Screenshots

<img src="docs/screens.svg" alt="Sliding view of the home page, about page and keyboard shortcuts" width="100%">

<details>
<summary><b>See each screen</b></summary>

![Home page](docs/screenshots/home.png)
![About page](docs/screenshots/about.png)
![Keyboard shortcuts](docs/screenshots/shortcuts.png)

</details>

<img src="docs/divider.svg" alt="" width="100%">

## 🎯 What it does

Gyaansetu (ज्ञानसेतु, “bridge of knowledge”) adapts video lessons to how you see, hear, read and move.

| Need | What Gyaansetu offers |
| --- | --- |
| Slides are hard to see | Read Screen speaks the text on the video frame |
| Hands-free control | Voice commands and keyboard shortcuts |
| Distractions | Focus mode |
| Listening is difficult | Captions control on YouTube |
| Settings on every visit | Preferences saved to your account |

Built for YouTube, with generic support for Physics Wallah and Unacademy.

## 🧠 How it works

<img src="docs/how-it-works.svg" alt="Open a lecture, press H, AI reads the frame, listen" width="100%">

| Key | Action | Voice command |
| --- | --- | --- |
| `F` | Focus mode | focus mode |
| `G` | Voice commands | stop listening |
| `H` | Read Screen | read screen |
| `?` | Shortcut list | |
| `Esc` | Stop speech, close panels | |

You can also say **play / चलाओ**, **pause / रुको** and **captions on**.

<img src="docs/divider.svg" alt="" width="100%">

## 🏗️ Architecture

<img src="docs/architecture.svg" alt="React website, Express API on Render, MongoDB Atlas, Google Gemini" width="100%">

Secrets stay on the server. The extension ZIP is built during deployment.

## 🚀 Run it yourself

```bash
git clone https://github.com/1809gaurav/Gyaansetu-Extension.git
cd Gyaansetu-Extension
npm install --prefix server
npm install --prefix client
cp server/.env.example server/.env   # then fill in your values
npm run dev --prefix server
npm run dev --prefix client          # second terminal
```

Deployment steps are in [HOSTING.md](HOSTING.md).

## 📌 Good to know

- Read Screen sends the current video frame to Google Gemini. It can make mistakes.
- Voice features depend on browser support. Chrome is recommended.

## 🤝 Built with AI help

Built with help from Cursor and Claude. Read Screen uses Google Gemini.
