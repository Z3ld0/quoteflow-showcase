# QuoteFlow

Quoting and proposal tracking for small service businesses.

![QuoteFlow dashboard with fictional sample data](public/portfolio/desktop.png)

## What it does

- Turn service requests into opportunities and itemized quotes in CAD.
- Keep proposal versions, approvals, and next steps in one place.
- Export a proposal and review the customer-facing workflow before sending anything.

## Try it locally

With Node.js 24 and the pinned pnpm version:

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open http://127.0.0.1:3000 and choose **Try demo → Explore sample screens**. The read-only sample uses fictional data and needs no backend. The editable workflow requires a separately configured local Supabase instance; see [Operations](docs/OPERATIONS.md) and [Security](SECURITY.md). Real email delivery and payments are not included.

Maintained by [Yediel Cojuc](https://www.ycojuc.dev/).
