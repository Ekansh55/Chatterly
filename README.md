# Chatterly — Real-Time Team Collaboration

Chatterly is a full-stack team collaboration app built with React 18, Vite, Node.js, Express, Socket.IO and MongoDB/Mongoose. It combines direct/group messaging with file sharing, message search, emoji reactions and a conversation task board.

## Features

### Messaging and collaboration
- Email/username registration and login with bcrypt password hashing and JWT authentication.
- Direct and group conversations with membership checks.
- Real-time messages, typing indicators, online presence, unread counts and read receipts using Socket.IO.
- Edit/delete message ownership checks on the backend.
- Emoji reactions synchronized through Socket.IO and persisted to MongoDB.
- Message search endpoint with a MongoDB text index and in-memory fallback.
- Export conversation history and share formatted code snippets.

### File sharing
- Upload up to five attachments per message (10 MB each): JPEG, PNG, GIF, WebP, PDF, DOC, DOCX and TXT.
- Image previews and downloadable file cards in chat.
- Multer disk storage uses generated filenames; uploaded files are stored in `backend/uploads`.
- Configure cloud/object storage before deploying files that must be shared across multiple server instances. Local uploads are not automatically backed up or replicated.

### Task board
- Create tasks inside a conversation, assign them to a conversation member, set priority and due date.
- Update task status: To do, In progress, Done.
- Full create/read/update/delete API with role checks: assignees may update status; task creators and conversation admins/creators can manage tasks; task creators or conversation admins can delete tasks.
- Task data is persisted in MongoDB and restored on backend startup.

### Interface
- Refined dark workspace with indigo accents, responsive navigation, attachment previews and a task board modal.
- Loading, empty and error states across the main flows.

## Project structure

```text
chatterly_full/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/       # Auth, conversations, messages, uploads, tasks
│   │   ├── database/          # Mongo connection, restore and seed
│   │   ├── middleware/        # JWT, Socket auth and Multer upload
│   │   ├── models/            # User, Conversation, Message, Task
│   │   ├── repositories/
│   │   ├── routes/
│   │   ├── sockets/
│   │   └── server.js
│   ├── uploads/               # Created automatically; ignored by Git
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── App.jsx
│   │   └── index.css
│   └── package.json
└── README.md
```

## Requirements
- Node.js 18 or newer
- npm 9 or newer
- MongoDB Atlas or a local MongoDB server (the app can fall back to memory mode if MongoDB is unavailable, but persistent storage requires MongoDB)

## Setup

1. Open the project root in VS Code.
2. Create `backend/.env` by copying `backend/.env.example` and set your MongoDB URI and a private JWT secret. Never commit `.env`.
3. Install dependencies:

```bash
cd backend
npm install
```

In a second terminal:

```bash
cd frontend
npm install
```

4. Start the backend (terminal 1):

```bash
cd backend
npm run dev
```

5. Start the frontend (terminal 2):

```bash
cd frontend
npm run dev
```

6. Open `http://localhost:5173`. Backend health check: `http://localhost:5000/api/health`.

The Vite development proxy forwards `/api`, `/socket.io` and `/uploads` to port 5000. If you set `VITE_API_URL` in `frontend/.env`, use the backend origin, for example `http://localhost:5000`.

## Important API routes

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/conversations/:conversationId/messages/upload` | Send message with file attachments (multipart field `attachments`) |
| GET | `/api/messages/search?conversationId=...&q=...` | Search messages in a conversation |
| POST | `/api/messages/:id/reactions` | Toggle an emoji reaction |
| PUT | `/api/messages/:id` | Edit own message |
| DELETE | `/api/messages/:id` | Delete own message |
| GET | `/api/tasks?conversationId=...` | List conversation tasks |
| POST | `/api/tasks` | Create a task |
| PUT | `/api/tasks/:id` | Update a task (RBAC enforced) |
| DELETE | `/api/tasks/:id` | Delete a task (RBAC enforced) |

All routes above require `Authorization: Bearer <JWT>`.

## Notes before deployment
- Change `JWT_SECRET` to a long random secret and configure `CLIENT_ORIGIN` for the deployed frontend.
- Configure persistent object storage (for example S3-compatible storage) and authenticated download access before storing private user documents in production. The included local upload storage is intended for a single-server development/demo deployment.
- Use HTTPS in production and keep `.env`, MongoDB credentials and uploaded files out of source control.
- Run through registration/login, message CRUD, file upload/download, search, reaction persistence and task permissions with at least two test accounts before submitting.

## Bug-fix update: emoji picker and message deletion

- Emoji picker now stays open while selecting an emoji. Outside-click handling is scoped to the message action area instead of using a full-screen overlay that could intercept the click.
- Open message popovers remain above neighboring messages and keep their action buttons visible.
- Reaction API responses now update the current client's message state immediately, while Socket.IO continues to synchronize other participants.
- Message deletion updates the current client's message state from the successful API response, rather than depending only on a Socket.IO echo.
- Message deletion is persisted to MongoDB before the API reports success, so a deleted message does not reappear after a refresh or backend restart.
- The existing deletion behavior is a soft delete: the message is replaced with “This message was deleted”. Only the original sender can delete it.
