<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project architecture
- Preserve the imported VW Markets routes and domain modules while retaining the target TanStack runtime and generated Cloud integration; this keeps the source experience compatible with deployment.
- Use Lovable Cloud for profiles, roles, deposits, trades and private KYC documents; existing records require sanitized exports.
- Assign owner administration only from a server-side verified-email lifecycle trigger, never client metadata; this prevents unverified account privilege escalation.
- Keep app media in scoped Lovable assets pointers and the favicon in public; imported pointers from another project cannot be reused.
- The Market list uses small scoped WebP instrument assets with reserved dimensions; keep unavailable daily changes explicitly unavailable rather than synthesizing percentages.
- Retry module-loading errors with a full document reload, while retaining router retries for other errors; rejected dynamic imports remain cached within a page.
