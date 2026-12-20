# ShopKart Frontend

React 19 and Vite customer, seller, and admin frontend.

## Start

```powershell
cd frontend
npm install
npm run dev
```

Set `VITE_API_BASE_URL` in `frontend/.env` if the backend does not run at `http://localhost:3000/api`.

## AI Shopping Assistant

The floating assistant uses `POST /api/ai/chat`. It is shown on customer-facing main-layout pages. Public product questions use database-backed tools; order questions require the authenticated customer role.

Configure the backend Gemini credentials in `backend/.env`:

- `GEMINI_API_KEY`
- `GEMINI_MODEL=gemini-2.5-flash`

Obtain an API key from Google AI Studio. Never place it in a `VITE_*` variable or frontend file.
"# ShopKart" 
"# ShopKart" 
