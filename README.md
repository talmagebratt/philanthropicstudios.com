# philanthropicstudios.com

Static site, hosted free on GitHub Pages. New YouTube uploads show up on their own: the site rebuilds every 4 hours and pulls the channel's latest videos and Shorts.

## Changing things

Everything you'll normally change is in `data/site.json`:

- `fundraisers`: add, edit, or remove Giver Stories campaigns (title, person, location, goal, url, blurb)
- `socials`: your YouTube, Instagram, TikTok, Facebook links
- `email`: where contact form messages go

Edit the file on GitHub, commit, and the site updates in about a minute.

Copy (headline, about section) is in `src/index.html`. Colors and fonts are at the top of `src/styles.css`.

## Going live (one time)

1. Create a GitHub repository named `philanthropicstudios.com` (public) and upload everything in this folder, including the hidden `.github` folder.
2. In the repo: **Settings > Pages > Build and deployment > Source: GitHub Actions**.
3. Go to the **Actions** tab and run **Build and deploy** once.
4. **Settings > Pages > Custom domain**: enter `philanthropicstudios.com`, save, then tick **Enforce HTTPS** once it's available.
5. At your domain registrar, set these DNS records (delete any old A or CNAME records for `@` and `www` first):

   | Type  | Name | Value |
   |-------|------|-------|
   | A     | @    | 185.199.108.153 |
   | A     | @    | 185.199.109.153 |
   | A     | @    | 185.199.110.153 |
   | A     | @    | 185.199.111.153 |
   | CNAME | www  | YOUR-GITHUB-USERNAME.github.io |

   DNS can take from a few minutes to a few hours.
6. Send yourself a test message from the contact form. The first one triggers an activation email from FormSubmit to talmage@philanthropicstudios.com. Click **Activate** and every message after that lands in your inbox.

## Local build

```
node scripts/build.mjs   # outputs dist/
```
