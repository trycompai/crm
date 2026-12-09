# Service CRM goal

Give a service team one client history from the first request through payment.
Use Jobber's [service workflow](https://help.getjobber.com/en/articles/jobber-workflow-overview/) as the reference.

- Collect requests from forms, phone calls, and email. Link each request to the client and service location.
- Turn a request into a quote or a scheduled job. Keep source details and show the next action.
- Track quote approvals, deposits, recurring visits, team assignments, and job completion.
- Create invoices from completed work. Show transaction status, refunds, and receipts in the client history.
- Let clients request work, approve quotes, check appointments, and pay invoices from a client portal.
- Give users a short menu and one clear next action at each stage. Give MCP agents the same permissions and state checks.

The Forms inbox is the first part of request intake. The payment connection needs the provider that owns the existing transactions.

## QA goal

Verify the workflow from a captured request to a reconciled payment with test data.
Use a workspace member, an admin, and a user without workspace access.

- Forms preserve captured responses and display the reason when contact filing stops. Search, filters, and pagination work together.
- Contact history shows only submissions linked to that contact. Users without workspace access cannot read submissions.
- A request converts once, even when the user retries. It retains its client and source through the quote, job, and invoice.
- Payment retries produce one charge. Failed charges leave the invoice open. Refunds appear in transaction history.
- MCP shows setup failures and respects workspace roles. Disconnecting a provider blocks further tool calls.
- A rep can complete each workflow with a keyboard. Empty results and failed actions explain what to do next.

Run type checks, lint, and the full test suite before marking the PR ready. Verify payments in the provider's sandbox.
