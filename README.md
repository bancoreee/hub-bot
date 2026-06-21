# HUB Bot

A fully featured Discord product delivery bot built with discord.js v14 and SQLite. Manage products, deliver license keys automatically, accept payments via PayPal/Robux/crypto, and handle customer support through an integrated ticket system.

---

## Features

- 🛒 **Product shop** — list products with prices, descriptions, and stock counts
- 🔑 **License key delivery** — keys are automatically DMed to buyers on approval
- 🎫 **Ticket system** — buyers open tickets to submit payment proof; approve/deny happens directly inside the ticket
- 💳 **Multiple payment methods** — PayPal, Roblox gamepass (per product), and 8 crypto currencies (BTC, ETH, SOL, USDT, LTC, XRP, BNB, DOGE)
- 👑 **Role granting** — automatically assign a Discord role on purchase
- 📋 **Audit log** — every approval and denial is logged to a dedicated channel
- 🌐 **Multi-server** — all data is isolated per guild
- ❌ **Order cancellation** — buyers can cancel their own pending orders

---

## How It Works

1. Admin adds a product with `/product add` and stocks it with `/key add`
2. Buyer browses `/shop` and places an order with `/buy`
3. Buyer pays via their preferred method, then opens a ticket
4. Ticket automatically displays the order details with **Approve** and **Deny** buttons
5. Admin verifies payment → clicks **Approve** → key is DMed to buyer, role granted, ticket closes automatically

---

## Commands

### Customer Commands
| Command | Description |
|---|---|
| `/shop` | Browse available products |
| `/buy product_id` | Place an order |
| `/orders` | View your order history |
| `/redeem key` | Redeem a license key directly |
| `/cancel order_id` | Cancel a pending order |

### Admin Commands
| Command | Description |
|---|---|
| `/product add` | Add a product (name, description, price, gamepass link, role) |
| `/product edit` | Edit an existing product |
| `/product remove` | Remove a product |
| `/key add` | Add a license key to a product |
| `/stock product_id` | Check remaining keys for a product |
| `/order all` | View all orders (filterable by status) |
| `/ticket setup` | Post the Open Ticket button in your support channel |

---

## Setup

### 1. Clone and install

```bash
git clone https://github.com/YourUsername/hub-bot.git
cd hub-bot
npm install
```

### 2. Create your `.env` file

```bash
copy .env.example .env
```

Fill in your values:

```env
DISCORD_TOKEN=your_bot_token
CLIENT_ID=your_client_id
GUILD_ID=your_guild_id
ORDERS_CHANNEL_ID=channel_for_order_logs
AUDIT_LOG_CHANNEL_ID=channel_for_audit_logs
ADMIN_ROLE_ID=your_admin_role_id
SUPPORT_CHANNEL_ID=channel_where_ticket_button_is_posted
TICKET_CATEGORY_ID=category_where_ticket_channels_are_created

# Crypto addresses (leave blank to hide)
BTC_ADDRESS=
ETH_ADDRESS=
SOL_ADDRESS=
USDT_ADDRESS=
LTC_ADDRESS=
XRP_ADDRESS=
BNB_ADDRESS=
DOGE_ADDRESS=
```

### 3. Invite the bot

Go to Discord Developer Portal → OAuth2 → URL Generator → select `bot` + `applications.commands` → permissions: **Administrator**

### 4. Deploy commands and start

```bash
npm run deploy
npm start
```

### 5. Set up tickets

Run `/ticket setup` in your server to post the Open Ticket button in your support channel.

---

## Tech Stack

- [discord.js](https://discord.js.org/) v14
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [dotenv](https://github.com/motdotla/dotenv)
- Node.js 18+
