# Kcal Kit

BMI, calorie burn, goal planner, recipe maker and swap finder in one site.

- `index.html` is the whole website.
- `netlify/functions/ai.mjs` is the small server that writes recipes and swaps. It calls Claude with your API key, so visitors need no account.

## Put it online (about 15 minutes, all in the browser)

1. **Get an API key.** Sign in at console.anthropic.com, add a little credit, and create an API key. Under Limits, set a monthly spend limit you're comfortable with.
2. **Upload to GitHub.** Create a new repository on github.com, choose "uploading an existing file", and drag in everything from this folder (index.html, netlify.toml, README.md and the netlify folder).
3. **Connect Netlify.** At app.netlify.com choose Add new site, then Import an existing project, pick GitHub and your repository, and click Deploy. Leave the build settings as they are.
4. **Add the key.** In Netlify open Site configuration, then Environment variables, and add `ANTHROPIC_API_KEY` with your key. Then go to Deploys and choose Trigger deploy.
5. **Get your link.** Under Site configuration, Change site name gives you an address like `kcalkit.netlify.app`. Share that.

## Settings you can change (Netlify environment variables)

- `ANTHROPIC_MODEL`: which Claude model to use. Default `claude-haiku-5-5`, the cheapest.
- `RATE_LIMIT_PER_HOUR`: recipes and swaps one visitor can make per hour. Default 30.

Any edit you push to GitHub goes live automatically.
