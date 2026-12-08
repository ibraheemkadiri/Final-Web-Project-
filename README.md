
# Sofra — AI Service Hub

Sofra is a frontend platform that demonstrates AI-powered customer service solutions for businesses.

## Services

- AI Waiter
- AI Call Center

## Features

- Interactive service demonstrations
- Business dashboard
- Super admin dashboard
- Demo login, self-registration and logout
- Subscription management and self-service renewal after expiry
- Simulated card checkout and cash approval
- Payment history
- Dynamic pricing
- Custom restaurant menus
- Custom knowledge base
- Order and request management
- Contact inquiries
- Responsive design

## Technologies

- HTML5
- CSS3
- Vanilla JavaScript
- JSON
- Fetch API
- LocalStorage
- SessionStorage
- Git and GitHub

## Project Structure

    index.html
    pages/
    css/
    js/
    data/
        accounts.json
        plans.json
        demo-data.json
    README.md

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Super Admin | admin@hub.com | admin123 |
| Beirut Grill | grill@demo.com | 1234 |
| Zahle Clinic | clinic@demo.com | 1234 |

Service availability depends on the subscription status.

## Team

- Ibrahim Kadiri
- Bilal
- Fadi

## How to Run

1. Clone the repository.
2. Open the project in VS Code.
3. Run index.html using Live Server.

## Data Management

Initial data is loaded from JSON files using the Fetch API.

LocalStorage stores accounts, subscriptions, plans, payments, menus, orders, requests and inquiries.

SessionStorage manages the current login session.

## Limitations

Sofra is a frontend demonstration.

AI conversations and card payments are simulated using JavaScript. No real money is collected.

Authentication and data storage are client-side only.

Data is not synchronized between different browsers or devices.

Demo credentials are publicly accessible and must not be used for real accounts.
