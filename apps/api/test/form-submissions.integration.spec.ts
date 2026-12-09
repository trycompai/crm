import { afterAll, beforeAll, expect, test } from "bun:test";
import { DEFAULT_WORKSPACE_NAME, WORKSPACE_ID } from "@crm/auth/organization";
import { db } from "@crm/db";
import { workspaceSlug } from "@crm/db/workspace";
import { createCache } from "cache-manager";
import { FORM_SUBMISSIONS_PAGE_SIZE } from "../src/tracking/tracking.config";
import { TrackingService } from "../src/tracking/tracking.service";
import { TrackingConfigService } from "../src/tracking/tracking-config.service";

const id = crypto.randomUUID();
const userId = `forms-${id}`;
const host = `${id}.example.test`;
const contactId = `client-${id}`;
const service = new TrackingService(
	db,
	new TrackingConfigService(db, createCache()),
);

beforeAll(async () => {
	await db.organization.upsert({
		where: { id: WORKSPACE_ID },
		update: {},
		create: {
			id: WORKSPACE_ID,
			name: DEFAULT_WORKSPACE_NAME,
			slug: workspaceSlug(DEFAULT_WORKSPACE_NAME),
			createdAt: new Date(),
		},
	});
	await db.user.create({
		data: {
			id: userId,
			name: "Forms reviewer",
			email: `${userId}@example.test`,
		},
	});
	await db.member.create({
		data: {
			id,
			organizationId: WORKSPACE_ID,
			userId,
			role: "member",
			createdAt: new Date(),
		},
	});
	await db.contact.create({
		data: { id: contactId, firstName: "Forms client", email: `client@${host}` },
	});
	await db.formSubmission.createMany({
		data: Array.from(
			{ length: FORM_SUBMISSIONS_PAGE_SIZE + 1 },
			(_, index) => ({
				id: `${id}-${index.toString().padStart(3, "0")}`,
				host,
				contactId: index === 0 ? contactId : null,
				path: "/request",
				fields: { Service: "Repair" },
				dedupeKey: `${id}-${index}`,
				createdAt: new Date("2026-12-01T00:00:00.000Z"),
			}),
		),
	});
});

afterAll(async () => {
	await db.formSubmission.deleteMany({ where: { host } });
	await db.contact.deleteMany({ where: { id: contactId } });
	await db.member.deleteMany({ where: { id } });
	await db.user.deleteMany({ where: { id: userId } });
});

test("contact history returns only submissions linked to the contact", async () => {
	const result = await service.formSubmissions(userId, {
		page: 1,
		q: "",
		contactId,
	});
	expect(result.items.map((item) => item.id)).toEqual([`${id}-000`]);
});

test("pages matching submissions and preserves captured fields", async () => {
	const first = await service.formSubmissions(userId, {
		page: 1,
		q: host.toUpperCase(),
	});
	const second = await service.formSubmissions(userId, { page: 2, q: host });
	expect(first.hasMore).toBe(true);
	expect(first.items).toHaveLength(FORM_SUBMISSIONS_PAGE_SIZE);
	expect(first.items.at(-1)?.id).toBe(`${id}-001`);
	expect(second.hasMore).toBe(false);
	expect(second.items.map(({ id, fields }) => ({ id, fields }))).toEqual([
		{ id: `${id}-000`, fields: { Service: "Repair" } },
	]);
});

test("refuses requests without a workspace membership", async () => {
	await expect(
		service.formSubmissions(`outsider-${id}`, { page: 1, q: host }),
	).rejects.toThrow("Only workspace members can view forms.");
});

test("filters out linked contacts before paginating", async () => {
	const result = await service.formSubmissions(userId, {
		page: 1,
		q: host,
		unlinked: true,
	});
	expect(result.items).toHaveLength(FORM_SUBMISSIONS_PAGE_SIZE);
	expect(result.items.every((item) => item.contactId === null)).toBe(true);
	expect(result.hasMore).toBe(false);
});
