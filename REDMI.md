# Full-Stack Chat App

A minimal Slack-style chat app built with React + Vite + Tailwind on the frontend and Node.js/Express + MongoDB on the backend. Real-time messaging is powered by Socket.io. Users can sign up, log in, join channels, chat, react to messages, and update their profile (including avatar uploads via Cloudinary). Presence and “last seen” are tracked.

---

## Features

- Auth (signup, login, logout) with HTTP-only JWT cookies
- Profile: update avatar (Cloudinary) and full name
- Channel messaging with emoji reactions
- Real-time updates (messages, reactions, online users) via Socket.io
- Presence: online users list and `lastSeen` timestamps
- Invite tokens to join channels
- Unit tests (Vitest) for auth controllers
- Global state management with Zustand

---

## Architecture

```mermaid
graph LR
  U["User (Browser)"] --> F["Frontend"]

  subgraph F [Frontend]
    C["UI Components"]
    Z["Zustand Stores"]
    AX["Axios"]
    SOC["Socket.io Client"]
    C --> Z
    Z --> AX
    Z --> SOC
  end

  F -->|HTTP| R["Express Router"]
  F <-->|WebSocket| WSS["Socket.io Server"]

  subgraph B [Backend]
    R --> MW["Auth Middleware"]
    MW --> CTR["Controllers"]
    WSS --> CTR
    CTR --> ODM["Mongoose"]
  end

  subgraph D [Database]
    DB[("MongoDB")]
    ODM --> DB
  end
```

---

## Technology Decisions

- **React + Vite**: Fast development server and modern build pipeline.
- **Tailwind CSS**: Utility-first styling for rapid UI iteration and consistent design.
- **Zustand**: Small, simple global store that fits chat-state needs well.
- **Axios**: Predictable HTTP client with interceptor support.
- **Socket.io**: Battle-tested real-time transport with rooms, broadcasting, and auto-reconnect.
- **Express**: Lightweight and familiar Node web framework.
- **MongoDB + Mongoose**: Flexible document model for chat entities (users, channels, messages, reactions).
- **Cloudinary**: Offloads image storage, transformations, and CDN delivery.
- **Vitest**: Fast unit testing for ESM/Node with straightforward mocking.

---

## Folder Structure

```
├── backend
│   ├── package.json
│   ├── package-lock.json
│   ├── src
│   │   ├── controllers
│   │   │   ├── auth.controller.js
│   │   │   ├── channel.controller.js
│   │   │   └── message.controller.js
│   │   ├── index.js
│   │   ├── lib
│   │   │   ├── cloudinary.js
│   │   │   ├── db.js
│   │   │   ├── socket.js
│   │   │   └── utils.js
│   │   ├── middleware
│   │   │   └── auth.middleware.js
│   │   ├── models
│   │   │   ├── channel.message.model.js
│   │   │   ├── channelMessage.reaction.js
│   │   │   ├── channel.model.js
│   │   │   ├── message.model.js
│   │   │   ├── message.reaction.js
│   │   │   └── user.model.js
│   │   └── routes
│   │       ├── auth.route.js
│   │       ├── channel.route.js
│   │       └── message.route.js
│   └── tests
│       └── auth.controller.test.js
├── frontend
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── postcss.config.js
│   ├── public
│   │   ├── avatar.png
│   │   ├── download.svg
│   │   └── vite.svg
│   ├── README.md
│   ├── src
│   │   ├── App.jsx
│   │   ├── components
│   │   │   ├── AuthImagePattern.jsx
│   │   │   ├── ChannelContainer.jsx
│   │   │   ├── ChannelMemberComponent.jsx
│   │   │   ├── ChatContainer.jsx
│   │   │   ├── ChatHeader.jsx
│   │   │   ├── MembersSidebar.jsx
│   │   │   ├── MessageInput.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── NoChatSelected.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   └── skeletons
│   │   │       ├── ChannelSkeleton.jsx
│   │   │       ├── MessageSkeleton.jsx
│   │   │       └── SidebarSkeleton.jsx
│   │   ├── constants
│   │   │   └── index.js
│   │   ├── index.css
│   │   ├── lib
│   │   │   ├── axios.js
│   │   │   └── utils.js
│   │   ├── main.jsx
│   │   ├── pages
│   │   │   ├── HomePage.jsx
│   │   │   ├── JoinChannelPage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   ├── ProfilePage.jsx
│   │   │   ├── SettingsPage.jsx
│   │   │   ├── SignUpPage.jsx
│   │   │   └── UserProfilePage.jsx
│   │   └── store
│   │       ├── useAuthStore.js
│   │       ├── useChannelStore.js
│   │       ├── useChatStore.js
│   │       └── useThemeStore.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── package.json
└── package-lock.json
```
