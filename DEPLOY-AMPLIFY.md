# Moving terns.tech from Vercel to AWS Amplify

Keep Vercel running until step 4 works.

1. AWS console > Amplify > Create new app > GitHub > authorise > `terns-tech/forknode`, branch `main`.
2. Amplify reads `amplify.yml` (serves `site/`, no build). If it offers Next.js/SSR, choose static hosting: the output directory is `site`. No environment variables are needed.
3. Open the `*.amplifyapp.com` address. Check the home page, `/vendors.html`, `/privacy.html` and the contact form.
4. Amplify > Hosting > Custom domains > add `terns.tech` and `www`, then change the DNS records as shown. Email (MX) records must stay as they are.
5. After a few days, remove the domain from Vercel. Update the hosting wording in `site/privacy.html` if needed.

Data: vendor entries live in `site/assets/vendors.json`, rebuilt with `python3 scripts/vendor-map/collect.py`.
There is no database. Submissions arrive by email.
