# jeffnet status

A tiny status page. A GitHub job checks the services listed in status.config.json every ~10 minutes
and saves the results; index.html shows them.

## Set up
1. Create a new public repo on GitHub called `status` (emsuregot/status) and put all these files in it.
   Keep the `.github` folder at the top.
2. Repo Settings > Actions > General > Workflow permissions > Read and write permissions.
3. Repo Settings > Pages > Source: Deploy from a branch > main / (root). Custom domain: status.jeffnet.blog.
4. At your DNS provider for jeffnet.blog add:  CNAME   status   ->   emsuregot.github.io
5. Actions tab > "Check services" > Run workflow (the first check), then wait a minute.

## Add a service
Edit status.config.json and add { "id": "bot", "name": "Discord bot", "url": "https://..." }.
Optional: "expect": 200 to require an exact status code.
A Discord bot has no web address by itself. When it exists, have it serve a tiny health URL
(most free hosts do this) and put that URL here.
