# AI Service Hub

A website where businesses can subscribe to AI assistants for customer service. Built for **COSC 333 - Web Programming** at Rafik Hariri University (RHU), Fall 2026, under Dr. Roaa Soloh.

## About the Project

AI Service Hub starts with two services:

- **AI Waiter:** helps restaurant customers ask about the menu and place orders.
- **AI Call Center:** answers common questions and records customer requests.

Visitors cannot create accounts. Only the **Super Admin** creates business accounts, assigns services, and disables access. Each business logs in to a private dashboard that shows only the services it subscribed to.

The assistants are text-based with scripted replies in JavaScript (no real AI backend).

## Team

| Name | Pages |
|---|---|
| Ibrahim Kadiri | Home, Pricing & Contact, Super Admin |
| Bilal | Login, Business Dashboard, AI Waiter |
| Fadi | Services Overview, Interactive Demo, AI Call Center |

## Pages (9)

| # | Page | File | Owner |
|---|---|---|---|
| 1 | Home | `index.html` | Ibrahim |
| 2 | Pricing & Contact | `pages/pricing-contact.html` | Ibrahim |
| 3 | Super Admin Dashboard | `pages/super-admin.html` | Ibrahim |
| 4 | Secure Login | `pages/login.html` | Bilal |
| 5 | Business Dashboard | `pages/business-dashboard.html` | Bilal |
| 6 | AI Waiter | `pages/ai-waiter.html` | Bilal |
| 7 | Services Overview | `pages/services.html` | Fadi |
| 8 | Interactive Demo | `pages/demo.html` | Fadi |
| 9 | AI Call Center | `pages/ai-call-center.html` | Fadi |

## Technologies

- HTML5 (semantic elements, forms, tables)
- CSS3 (Flexbox, media queries, mobile-first)
- Vanilla JavaScript (DOM, events)
- `localStorage` and `sessionStorage` with JSON for client-side data

## Design

| Color | Hex |
|---|---|
| Navy | `#14213D` |
| Cream | `#F4EDE0` |
| Coral | `#FF6B58` |

## Project Structure

```
Final-Web-Project-/
├── index.html
├── pages/        # all other pages
├── css/          # style.css (shared) + one CSS file per member
├── js/           # data.js (shared data functions) + page scripts
├── images/
└── README.md
```

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Super Admin | admin@hub.com | admin123 |
| Restaurant (AI Waiter only) | grill@demo.com | 1234 |
| Business (both services) | clinic@demo.com | 1234 |

## How to Run

1. Clone the repository: `git clone https://github.com/ibraheemkadiri/Final-Web-Project-.git`
2. Open the folder in VS Code.
3. Open `index.html` in a browser (or use the Live Server extension).

## Team Workflow

- Each member works on their own branch and edits only their own files.
- Changes reach `main` through Pull Requests.
- Shared files (`style.css`, `data.js`) are changed only after agreeing as a team.
