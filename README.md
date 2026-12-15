# The Offside Club Website

Plain HTML, CSS and JavaScript. No build step, no dependencies, nothing to
install. The words, pictures, pages and buttons are all editable from the admin
panel at `/admin.html`, without touching any of these files.

Live at **https://site-eight-ruby-62.vercel.app** (also https://offside-club.vercel.app when that domain is pointed)

```
index.html          home
about.html          the story
gallery.html        photos
register-team.html  tournament team entry form
join.html           booking steps + membership form
page.html           renders every page you create yourself, at /p/<name>
admin.html          the admin panel

style.css           all styling
app.js              nav, scroll animations, stat counter, gallery lightbox
cms.js              loads your edits and puts them on the page
cms-config.js       the Supabase address and public key
cms-defaults.js     the wording written into the pages, so the admin panel
                    opens showing real copy instead of empty boxes
supabase-schema.sql database setup, run once
vercel.json         serves photos from our own address, and /p/ pages
_redirects          the same two rules, for Netlify
photos/             the pictures that ship with the site
```

## The admin panel

Go to **/admin.html** and sign in. There is no sign-up: only your account can
make changes.

Every box already contains what the website currently says. Change the boxes
you want, press **Save changes** at the bottom, and anything you did not touch
stays exactly as it was. Every box has a **Put back** button that restores the
original wording.

The panel has these sections:

**Pages** — switch any page on or off, rename what it says in the menu, and
change the order. Switching a page off removes it from the menu everywhere, and
anyone opening its old link lands on the home page instead. Turn **Register
Team** off once a tournament is over, and back on for the next one.

You can also create new pages here. Give the page a title and build it from
headings, paragraphs, pictures and buttons. It gets its own address at
`/p/<name>` and appears in the menu.

Two guardrails: the home page cannot be switched off, and the five pages that
came with the site can be hidden but not deleted. Pages you create yourself can
be deleted.

**Buttons and links** — every button that sends someone somewhere else:
WhatsApp, Instagram, and whatever you add later. Change the wording, change the
address, switch one off, reorder them, or add a new one. Changes save as soon
as you click away from a box.

**Main pictures** — the background behind the heading at the top of every page,
and the tournament poster on the home page.

**Gallery photos** — drag photos in or tap to pick them. Big photos from a phone
are shrunk automatically so the site stays fast. Each one can have a caption,
and can be deleted.

**Home page / About page / Gallery page / Join page / Register team page** — all
the wording on each page. The Register team section also has a control for how
many player boxes the team form shows.

## Setting it up from scratch

Only needed if you are rebuilding this on a new Supabase project.

1. Create a Supabase project.
2. **SQL Editor > New query**, paste all of `supabase-schema.sql`, run it. It is
   safe to run more than once.
3. Copy your **Project URL** and **anon key** from *Project Settings > API* into
   `cms-config.js`. Both are public by design and safe to ship in the browser;
   what protects the data is the security set up by the SQL. Never put the
   service_role key or an `sbp_` token in that file.
4. **Authentication > Users > Add user** — create your admin email and password,
   and tick *Auto Confirm User*.
5. **Authentication > Providers > Email** — turn **off** *Enable sign ups*, so
   nobody can register themselves an admin account.
6. Open `/admin.html` and sign in.

## Publishing changes

The site deploys to Vercel from this repository. Editing text, pictures, pages
or buttons in the admin panel goes live on its own and needs no redeploy — only
changes to these files do.

## How it works

Everything the admin panel saves is an **override, never a dependency**. If
Supabase is unreachable, paused or slow, every page keeps the wording, menu and
buttons written into its own HTML. The site cannot go blank because of it. The
one exception is a page you created yourself, which has nothing else to show, so
it sends the visitor to the home page instead.

Worth knowing: switching a page off is a content decision, not a lock. The file
still exists on the server and the redirect happens in the browser. It is the
right tool for taking a page down, not for hiding something private.

## Notes

- The two forms go to Formspree (`mykranqr`). Submissions arrive in that inbox.
- Everything works without JavaScript: the pages render fully, only the
  animations and the photo viewer are skipped.
- Animations are switched off automatically for visitors who have "reduce
  motion" turned on.
- Gallery photos are served from this site's own address rather than the storage
  URL, and download as `offside-club-01.jpg` rather than a random filename.
- If the Supabase project in `cms-config.js` is paused or deleted, the public
  site keeps its built-in wording and the local photos under `/photos`. The
  admin panel will show **Database unreachable** instead of a silent save
  failure. Create a new project, paste the URL and anon key into
  `cms-config.js`, update the `/media` rewrite in `vercel.json` / `_redirects`,
  run `supabase-schema.sql`, and re-upload gallery photos.
