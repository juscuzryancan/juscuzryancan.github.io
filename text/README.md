# Text version and blog

Served at `/text/`, built with [Quartz](https://quartz.jzhao.xyz).

## Writing a post

Add `content/blog/my-post.md`:

```markdown
---
title: My post
date: 2027-01-05
tags:
  - notes
---

Text in Markdown.
```

Set `date`, or the post is dated by when it was built. `draft: true` keeps it off the site.

## Previewing

- `npm run text` rebuilds only the text version, for `npm run dev` to serve at http://localhost:3000/text/ (run it again after edits)
- `npm run build && npx serve out` serves the whole site, as deployed

About, Experience, Skills and Projects are generated from `lib/content.ts`; edit them there.
