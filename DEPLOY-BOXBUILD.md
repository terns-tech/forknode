# Replacing terns.tech with the box-build site (branch `boxbuild-site-replace`)

The new static site lives in `site/`. `vercel.json` tells Vercel to skip the Next.js build and serve `site/`.
The Next.js hackathon app is untouched in git: `main` still has it, so rollback = revert/redeploy `main`.

## Before merging - must do
2. Push this branch (NOT main) and open the Vercel preview URL. Check desktop + phone, send the form to yourself.
3. Decide what happens to the hackathon: `/login`, `/admin` and `/api/applications` stop working once `site/` is served.
   Export applicant data from Appwrite first if you still need it.
4. Only then merge to `main` (or promote the preview in Vercel > Deployments).

## Rollback
Vercel > Deployments > the last hackathon deployment > "Promote to Production" (instant), or `git revert` the merge.

## Mail
The sender in `boxbuild-site/mail/` runs on your computer, not on Vercel, and is not part of this branch.
