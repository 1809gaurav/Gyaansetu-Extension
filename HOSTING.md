# Gyaansetu ko host karna (Render + MongoDB Atlas)

Ek hi Render service website, API aur extension ka ZIP teeno deti hai.

## 1. Database (MongoDB Atlas)
1. mongodb.com/atlas par account banayein aur ek free cluster banayein.
2. **Database Access** mein user aur strong password banayein.
3. **Network Access** mein `0.0.0.0/0` add karein (Render ka IP badalta rehta hai, isliye password strong rakhein).
4. **Connect → Drivers** se connection string copy karein, password bharein aur `.net/` ke baad `gyaansetu` likhein.
   Password mein `@ # / :` jaise characters na rakhein.

## 2. Code GitHub par daalein
GitHub par ek **private** repository banayein, phir is folder mein:

    git init
    git add .
    git commit -m "Gyaansetu"
    git branch -M main
    git remote add origin <aapke-repo-ka-URL>
    git push -u origin main

## 3. Render
1. render.com par **New → Blueprint** chunein aur repository jodein (`render.yaml` apne aap padha jayega).
2. `MONGODB_URI` bharein. Read Screen chahiye to `VISION_API_KEY` (Gemini key) aur `VISION_MODEL` dono bharein, warna dono khaali.
3. Deploy ke baad `https://<naam>.onrender.com/health` mein `"db":"connected"` dikhna chahiye.

Model ka naam jaanne ke liye apne computer par `server/.env` banakar `npm run list-models --prefix server` chalayein.

## 4. Extension
Live website ke Download page se ZIP lein. Usme aapki site ka address build ke time bhar jata hai.
Unzip → `chrome://extensions` → Developer mode → Load unpacked.

## Apna domain
Render mein domain jodne ke baad do variables set karke dobara deploy karein:
`SITE_URL=https://aapka-domain` aur `CLIENT_ORIGIN=https://aapka-domain`.

## Free plan
Kuch der (lagbhag 15 minute) use na ho to service so jati hai, aur pehli request dheemi hoti hai.
