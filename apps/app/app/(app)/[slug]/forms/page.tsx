import { Button } from "@crm/ui/components/button";
import { Input } from "@crm/ui/components/input";
import {
	PageShell,
	PageShellActions,
	PageShellContent,
	PageShellDescription,
	PageShellHeader,
	PageShellHeading,
	PageShellLoading,
	PageShellTitle,
} from "@crm/ui/components/page-shell";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@crm/ui/components/table";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { requireSession } from "@/lib/session";
import { getServerTrpcClient } from "@/lib/trpc/server";

export const metadata: Metadata = { title: "Forms" };

const dateFormat = new Intl.DateTimeFormat("en", {
	dateStyle: "medium",
	timeZone: "UTC",
});

const formsSearch = z.object({
	q: z.string().trim().max(253).catch(""),
	contactId: z.string().min(1).max(128).optional().catch(undefined),
	unlinked: z.literal("1").optional().catch(undefined),
	page: z
		.string()
		.pipe(z.coerce.number<string>().int().min(1).max(100_000))
		.catch(1),
});

export default function FormsPage(props: PageProps<"/[slug]/forms">) {
	return (
		<Suspense fallback={<PageShellLoading shape="table" />}>
			<FormsInbox {...props} />
		</Suspense>
	);
}

async function FormsInbox({
	params,
	searchParams,
}: PageProps<"/[slug]/forms">) {
	const [{ slug }, query] = await Promise.all([
		params,
		searchParams,
		requireSession(),
	]);
	const {
		q,
		page,
		contactId,
		unlinked: unlinkedParam,
	} = formsSearch.parse(query);
	const unlinked = !contactId && unlinkedParam === "1";
	const path = `/${slug}/forms`;
	const result = await getServerTrpcClient().tracking.formSubmissions.query({
		page,
		q,
		contactId,
		unlinked,
	});
	const filters = new URLSearchParams();
	if (contactId) filters.set("contactId", contactId);
	if (unlinked) filters.set("unlinked", "1");
	const formsUrl = (params: URLSearchParams) =>
		params.size ? `${path}?${params}` : path;
	const clearSearchUrl = formsUrl(filters);
	if (q) filters.set("q", q);
	const toggleFilter = new URLSearchParams(filters);
	if (unlinked) toggleFilter.delete("unlinked");
	else toggleFilter.set("unlinked", "1");
	const pageUrl = (number: number) =>
		`${path}?${new URLSearchParams([...filters, ["page", String(number)]])}`;

	return (
		<PageShell>
			<PageShellHeader>
				<PageShellHeading>
					<PageShellTitle>
						{contactId ? "Contact form submissions" : "Forms"}
					</PageShellTitle>
					<PageShellDescription>
						Review website submissions and open the contacts they created or
						updated.
					</PageShellDescription>
				</PageShellHeading>
				<PageShellActions>
					<Button asChild variant="outline">
						{contactId ? (
							<Link href={path}>All submissions</Link>
						) : (
							<Link href={`/${slug}/settings/tracking`}>Tracking settings</Link>
						)}
					</Button>
				</PageShellActions>
			</PageShellHeader>
			<PageShellContent>
				<form action={path} className="flex flex-wrap items-center gap-2">
					{contactId && (
						<input type="hidden" name="contactId" value={contactId} />
					)}
					{unlinked && <input type="hidden" name="unlinked" value="1" />}
					<Input
						aria-label="Search submissions"
						name="q"
						type="search"
						defaultValue={q}
						placeholder="Search email or website"
						maxLength={253}
						className="max-w-xs"
					/>
					<Button type="submit" variant="outline">
						Search
					</Button>
					{q && (
						<Button asChild variant="ghost">
							<Link href={clearSearchUrl}>Clear search</Link>
						</Button>
					)}
					{!contactId && (
						<Button asChild variant="outline">
							<Link href={formsUrl(toggleFilter)}>
								{unlinked
									? "Show all submissions"
									: "Show submissions without a contact"}
							</Link>
						</Button>
					)}
				</form>
				{result.items.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						{q
							? "No submissions match this search."
							: page > 1
								? "There are no submissions on this page."
								: contactId
									? "This contact has no linked form submissions."
									: unlinked
										? "No submissions without a contact."
										: "Website form submissions appear here after tracking captures them."}
					</p>
				) : (
					<Table aria-label="Form submissions">
						<TableHeader>
							<TableRow>
								<TableHead>Submitted (UTC)</TableHead>
								<TableHead>Email</TableHead>
								<TableHead>Website</TableHead>
								<TableHead>Contact</TableHead>
								<TableHead>Response</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{result.items.map((item) => {
								const fields = Object.entries(item.fields);
								return (
									<TableRow key={item.id}>
										<TableCell>
											<time dateTime={item.createdAt}>
												{dateFormat.format(new Date(item.createdAt))}
											</time>
										</TableCell>
										<TableCell>{item.email ?? "No email"}</TableCell>
										<TableCell className="max-w-xs whitespace-normal break-all">
											{item.host}
											{item.path}
										</TableCell>
										<TableCell className="max-w-xs whitespace-normal">
											{item.contactId ? (
												<Button asChild variant="link">
													<Link href={`/${slug}/contacts/${item.contactId}`}>
														Open contact
													</Link>
												</Button>
											) : (
												(item.skipReason ??
												(item.filedAt ? "Contact removed" : "Awaiting filing"))
											)}
										</TableCell>
										<TableCell className="max-w-sm whitespace-normal">
											{fields.length ? (
												<details>
													<summary>View response</summary>
													<dl className="grid gap-2 break-words">
														{fields.map(([name, value]) => (
															<div key={name}>
																<dt className="font-medium">{name}</dt>
																<dd className="whitespace-pre-wrap">{value}</dd>
															</div>
														))}
													</dl>
												</details>
											) : (
												"No captured fields"
											)}
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				)}
				{(page > 1 || result.hasMore) && (
					<nav
						aria-label="Form submission pages"
						className="flex items-center gap-2"
					>
						{page > 1 && (
							<Button asChild variant="outline">
								<Link href={pageUrl(page - 1)}>Previous</Link>
							</Button>
						)}
						<span className="text-sm">Page {page}</span>
						{result.hasMore && page < 100_000 && (
							<Button asChild variant="outline">
								<Link href={pageUrl(page + 1)}>Next</Link>
							</Button>
						)}
					</nav>
				)}
			</PageShellContent>
		</PageShell>
	);
}
