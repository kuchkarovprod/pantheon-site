# PANTHEON — сайт студии

## Структура
- `index.html` — собранная страница сайта с переопределением шрифтов (`<style id="custom-fonts-override">`) и подключением локальных обложек кейсов.
- `fonts/` — локальные шрифты (`bebasneuecyrillic.ttf`, `Manrope.ttf`).
- `covers/` — обложки кейсов (`16:9`, JPEG): `pavel-sales.jpg`, `artem-nesterenko.jpg`, `viktor-golang.jpg`, `michelle-broker.jpg`.

## Локальный запуск
```powershell
python -m http.server 8080 --bind 127.0.0.1
```
После запуска сайт доступен на `http://127.0.0.1:8080/`.

## Правило совместной работы (2 Antigravity)
1. **Делите зоны:** договаривайтесь заранее, кто какие блоки или файлы правит (например, один — кейсы и обложки, второй — hero/услуги).
2. **Перед каждой правкой:**
   ```powershell
   git pull --rebase origin main
   ```
3. **После правки и проверки:**
   ```powershell
   git add .
   git commit -m "Краткое описание правки"
   git push origin main
   ```
4. **Рискованные правки:** делайте в отдельной ветке и смотрите Preview-ссылку в Vercel перед слиянием в `main`.
