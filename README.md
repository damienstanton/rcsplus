# RCS+

Small, fast, phone-only web tools that fill gaps in mixed iPhone/Android RCS group chats.
Plain HTML, CSS and ES modules: no build step, no framework. Hosted on GitHub Pages.

## Polls

1. Open the site, type a question and options, tap **Create poll**.
2. The share sheet opens with a short link like `https://<host>/#k3x9qa`. Send it to the group.
3. Anyone who taps it votes with one tap, sees live results, and can change their vote.
4. Whoever made the poll can delete it (and all votes) from the poll page on the same phone.

One vote per browser, enforced by the database rules via Firebase anonymous sign-in. No accounts, no names.

## Setup

### 1. Firebase (stores polls and votes)

1. Create a project at <https://console.firebase.google.com> (the free Spark plan is enough).
2. **Build > Authentication > Sign-in method**: enable **Anonymous**.
   Under **Settings > Authorized domains**, add your Pages host (e.g. `damienstanton.github.io`).
3. **Build > Realtime Database**: create a database, then paste `database.rules.json` into the **Rules** tab and publish.
4. **Project settings > Your apps**: add a Web app and copy its config object into `js/config.js`.

Until `js/config.js` has a config, the site runs in **demo mode**: data stays in that one browser.
Append `?demo` to any URL to force demo mode.

### 2. GitHub Pages

Repo **Settings > Pages > Source: GitHub Actions**. Every push to `main` deploys via `.github/workflows/pages.yml`.
A custom short domain (Settings > Pages > Custom domain) makes the links even shorter.

## Local dev

```sh
python3 -m http.server 8000   # then open http://localhost:8000 in a phone-sized window
```

## Data model (Realtime Database)

```
polls/{id}  = { q, opts: [..], n, owner: <uid>, at: <server time> }
votes/{id}/{uid} = <option index>
```

Poll ids are 6 characters from an unambiguous alphabet, which doubles as the shortlink.
Polls can't be listed, only opened by id.
