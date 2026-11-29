# Snapgram

Snapgram is a full-stack photo-sharing app built with React, Express, and MongoDB. It includes account registration/login, short-lived access tokens with rotating refresh tokens, profiles, follows, photo posts, video reels, direct messages with per-chat pastel themes and block/report controls, likes, comments, saved posts, reposts shown on profile grids, reel preferences and remix attribution, filtered photo/video stories with soundtracks, text stickers, mentions, polls, replies, reactions, and viewer lists, private story archives, editable profile highlights, Close Friends privacy, Explore, and admin moderation. Photo posts support multi-image carousels, captions, hashtags, people tags, locations, editable post details, and per-post comment/like visibility controls. Feed likes, double-tap likes, replies, comment likes, sharing, and saves are connected to the post API. Story owners can add eligible public stories to existing or new highlights, edit highlight names and custom covers, and add or remove archived stories. Public story and highlight viewers hide captions, tags, lyrics, track titles, private-only stickers, and viewer details; public text stickers are shared with story viewers. Story archives remain private to their author after the live story expires. Photo posts have saved brightness, contrast, saturation, rotation, and fit adjustments, alongside 20 HD-style filters. The composer includes a private, on-device image mood analyzer for story-filter and soundtrack suggestions, 100 original demo music loops with original lyrics, and a private library for user-uploaded sounds and lyrics. The chat theme studio generates custom palettes locally from mood/color prompts, including combined colors and pasted hex values; prompts are not sent to an AI service.

Messaging supports real-time one-to-one and group conversations over authenticated Socket.IO, with media attachments, replies, reactions, forwarding, unsending, message requests, read receipts, and privacy-aware online status. Likes, comments, follows, mentions, story reactions/replies/votes, and direct or group messages create in-app notifications that deep-link to the related post, story, profile, or conversation.

The public frontend opens on a responsive editorial-style landing page, with separate centered glass login and registration screens, an original Snapgram camera mark/favicon, and a public Explore preview. Signed-in Explore continues to use the existing API and authenticated app layout. Authenticated users can edit profile details and manage Close Friends in Settings; the Privacy Policy is available from the landing page and Settings.

## Feature checklist

This checklist describes the implemented scope, not full Instagram parity. Core API flows have automated MongoDB integration tests (`test:auth`, `test:profiles`, `test:posts`, `test:stories`, and `test:messages`); UI/build verification is not a substitute for testing every browser, device, and account combination.

### Implemented and covered by integration tests

- [x] Account registration, login, refresh, password reset, profiles, public/private follows, follow requests, Close Friends, and privacy-aware profile/content access.
- [x] Photo carousels and reels; post edits, deletion, drafts, publishing, archive/restore, pinning (maximum three), likes, comments/replies, reposts, saves, collections, and post reports.
- [x] Stories, mentions, polls, replies, reactions, view tracking, expiry, private archives, and editable highlights.
- [x] Direct and group messaging, requests, media, replies, reactions, forwarding, unsending, read receipts, and privacy-aware online status.
- [x] Notifications for supported activity, with destinations linked to the related post, story, profile, or conversation.
- [x] User/post/reel/hashtag/location search, Explore recommendations, account privacy controls, and saved collections.
- [x] Admin moderation and report review.

### Partial or limited

- [ ] Post editing changes metadata but does not replace the uploaded media. Deleting a post is permanent; there is no recently-deleted recovery flow.
- [ ] Stories support polls, reactions, replies, mentions, and archives, but not quiz/question/countdown stickers or reusable story templates.
- [ ] Collaboration/remix support is limited to attribution and existing post fields; there is no complete invitation/approval workflow for collaborative publishing.
- [ ] Audio selection uses original demo tracks and user-uploaded sounds; there is no searchable licensed music catalog or audio-focused search.
- [ ] Account reporting is available from messaging; post reporting is available from post options. There is no separate report flow for every content type.
- [ ] Responsive layouts and key lifecycle flows have been checked, but exhaustive cross-device/browser accessibility and interaction testing remains outstanding.

### Not implemented or dependent on external infrastructure

- [ ] Notes, disappearing/vanish messages, multiple-account switching, profile QR sharing, professional account insights, activity history, and a full account-deactivation workflow.
- [ ] Live streaming requires a streaming service and infrastructure that this project does not include.
- [ ] Licensed music discovery/selection requires a third-party catalog and appropriate licensing.
- [ ] Full parity with Instagram is not claimed; features that require unavailable services, rights, or infrastructure are not represented as complete.

## Requirements

- Node.js 18 or newer
- MongoDB running locally or a MongoDB connection string

## Run locally

1. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` to local values. Configure `CLIENT_ORIGIN` if the frontend uses a different origin.
   To enable password reset emails, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM`. During `npm run dev`, if SMTP is not configured, a development-only reset link is shown in the UI for local testing. Production requires SMTP and never returns reset tokens in API responses. Reset links are single-use and expire after 15 minutes.
2. Install dependencies from the project root:

   ```sh
   npm install
   npm install --prefix backend
   npm install --prefix frontend
   ```

3. Optionally add demo users and posts:

   ```sh
   npm run seed
   ```

   The seed creates 50 community accounts plus 3 featured accounts, with sample photos and 54 reels. Seeded accounts use password `snapgram123`; featured emails are `maya@snapgram.dev`, `leo@snapgram.dev`, and `nina@snapgram.dev`, and the admin account is `admin@snapgram.dev`. Change or remove these demo credentials before deployment.

4. Start the API and frontend:

   ```sh
   npm run dev
   ```

   The frontend is served at `http://localhost:5173` and the API at `http://localhost:5000`. The frontend API base URL is set in `frontend/.env`; copy `frontend/.env.example` as a starting point if you need to change it.

5. Verify the authentication module against MongoDB:

   ```sh
   npm run test:auth
   ```

   This creates two temporary accounts in an isolated MongoDB database, tests registration, duplicate/available usernames, email and username login, password reset, refresh rotation, logout revocation, then drops the test database.

6. Verify profiles and follow privacy against MongoDB:

   ```sh
   npm run test:profiles
   ```

   This exercises profile ownership, profile editing, public follows, private follow requests, follower/following lists, and private content visibility using three temporary accounts in a disposable database.

7. Verify post creation, feed visibility, edits, and interactions against MongoDB:

   ```sh
   npm run test:posts
   ```

   This checks multi-image posts, tags, account-specific feeds, post likes/saves, comments and replies, edit/delete authorization, and private-account post visibility with three temporary accounts.

8. Verify story privacy, interactions, expiry, archive, and highlights against MongoDB:

   ```sh
   npm run test:stories
   ```

   This exercises photo/video story creation, mentions, public/private stickers, Close Friends and hidden-viewer rules, one-view-per-account tracking, polls, replies, reactions, automatic expiry, and the complete highlight create/edit/add/remove/delete lifecycle with three temporary accounts.

9. Verify message requests, direct and group conversations, message actions, read receipts, and notification destinations against MongoDB:

   ```sh
   npm run test:messages
   ```

   This checks message request acceptance, replies, reactions, forwarding, unsending, media messages, group membership/read receipts, and message notification links with three temporary accounts.

For production, build the frontend with `npm run build` and run the API with `npm start`. Set `NODE_ENV=production` to enable the secure refresh cookie setting, and serve the frontend/API over HTTPS. If the API is behind a reverse proxy, set `MEDIA_PUBLIC_ORIGIN` to the public API origin used to serve uploaded media.

## Project layout

- `backend/models/` — Mongoose schemas and indexes, including saved audio, direct messages, story archives/highlights, and the live Story expiration TTL index.
- `backend/controllers/` — Authentication, user, post, follow, message, story, and admin behavior.
- `backend/routes/` — REST endpoint definitions.
- `backend/middleware/` — Authentication, admin authorization, and error responses.
- `backend/config/` — MongoDB connection setup.
- `backend/assets/audio/` — original demo loops; regenerate them with `backend/scripts/generateDemoMusic.js`.
- `frontend/src/pages/` — Landing, authentication, feed, Explore, profile, create, saved, post drafts/archive library, story archive, settings, privacy policy, and admin screens.
- `frontend/src/components/` — Navigation, stories, post cards, and reusable UI elements.
- `frontend/src/context/` — Current-user authentication state.
- `frontend/src/api.js` — Fetch client with credentialed refresh-token renewal.

## API overview

- `/api/auth` — register, username availability, login, refresh, logout, current user, request password reset, and reset password. Access JWTs expire after 15 minutes; refresh tokens rotate in an HTTP-only, SameSite-strict cookie and are revoked on logout or password reset.
- `/api/users` — profiles, mutual-follow recommendations, user/post/reel/hashtag/location search, protected follower/following lists, profile/privacy editing, notification preferences, theme, Close Friends, and hidden-story audiences.
- `/api/posts` — 1–10-image photo carousels, single-video reels, feed, recommended Explore content, saved posts and owner-only collections, post CRUD, drafts/archive/restore, pinning, post reports, likes, comments, reposts (including profile-grid listings), per-viewer reel preferences, and remix attribution.
- `/api/follows` — follow/unfollow, private follow requests, request approval/decline, blocked/restricted/muted/favorite account lists, and story visibility controls. Muted accounts are excluded from feeds and Explore; restricted comments are private to the restricted person and post author.
- `/api/stories` — photo/video story creation, privacy-filtered listing and detail access, viewer tracking, reactions, replies, polls, deletion, private archives, and profile highlights (create, edit, add/remove archived stories, custom covers, and delete). Close Friends-only stories cannot be added to highlights.
- `/api/messages` — protected one-to-one and group conversations, message requests, media, replies, reactions, forwarding, unsending, read receipts, blocking/unblocking, and user reports. Authenticated Socket.IO events deliver live messages, read receipts, and privacy-aware presence. Post reports are created through `/api/posts/:postId/report` and reviewed with the other reports in `/api/admin`.
- `/api/notifications` — activity notifications for posts, comments, follows, mentions, stories, and messages, with links to their related content.
- `/api/media` — authenticated image/video/audio uploads (20 MB maximum); uploaded files are stored under `backend/uploads/`.
- `/api/music` — authenticated listing of original demo sounds and your saved tracks, with save/remove controls.
- `/api/admin` — admin-only user listing/deletion, post moderation, and report review.

Posts and stories accept public HTTP(S) image/video URLs or files uploaded from a device gallery. Music is selected from the demo library or uploaded from a device; direct audio-URL entry is not offered. Supported uploads are JPEG, PNG, GIF, WebP, MP4, WebM, MOV, MP3, M4A, WAV, and OGG, up to 20 MB. User-uploaded sounds are private to their owner; the 100 demo loops are original, procedurally generated tracks served from `backend/assets/audio/`. Regenerate the demo assets with `npm --prefix backend run generate:music`. Photo adjustments are stored with each post and used in feeds, profiles, and moderation previews. Reposts and reel-interest controls are saved per account; story archive copies remain private to their author after the live story expires. Image suggestions analyze pixel colors in the browser and do not upload the image to an AI service. The local upload directory is ignored by Git; production deployments should use durable storage and backups.
