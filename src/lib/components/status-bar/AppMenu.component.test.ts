import { fireEvent, render, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import AppMenu from './AppMenu.svelte';
import AdminAuthStore from '#lib/stores/new/data/AdminAuthStore.svelte.js';
import AnnouncementsStore from '#lib/stores/new/data/AnnouncementsStore.svelte.js';
import OfflineStore from '#lib/stores/new/data/OfflineStore.svelte.js';
import PlannerStore from '#lib/stores/new/data/PlannerStore.svelte.js';
import ProposalsStore from '#lib/stores/new/data/ProposalsStore.svelte.js';
import { MapToolsStore } from '#lib/stores/new/map/map-stores.svelte.js';
import type ModalStore from '#lib/stores/new/ui/ModalStore.svelte.js';
import ThemeStore from '#lib/stores/new/ui/ThemeStore.svelte.js';
import ToastStore from '#lib/stores/new/ui/ToastStore.svelte.js';

vi.mock('$env/dynamic/public', () => ({ env: {} }));
vi.mock('#lib/functions/announcements.remote.js', () => ({
	getAnnouncements: vi.fn(async () => [])
}));
vi.mock('#lib/utils/context.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('#lib/utils/context.js')>()),
	getAdminAuthStore: () => adminAuthStore,
	getAnnouncementsStore: () => announcementsStore,
	getMapToolsStore: () => mapToolsStore,
	getModalStore: () => modalStore,
	getOfflineStore: () => offlineStore,
	getProposalsStore: () => proposalsStore,
	getThemeStore: () => themeStore,
	getToast: () => toastStore
}));

const modalStore = {
	open: false,
	type: null as string | null,
	landingTab: null as unknown,
	openModal(type: string, data?: { landingTab?: unknown }) {
		this.open = true;
		this.type = type;
		this.landingTab = data?.landingTab ?? null;
	},
	closeModal() {
		this.open = false;
		this.type = null;
		this.landingTab = null;
	}
};
const themeStore = new ThemeStore();
const announcementsStore = new AnnouncementsStore();
const proposalsStore: ProposalsStore = new ProposalsStore(() => adminAuthStore.canReview);
const adminAuthStore: AdminAuthStore = new AdminAuthStore({
	modalStore: modalStore as unknown as ModalStore,
	plannerStore: new PlannerStore(() => null),
	proposalsStore
});
const mapToolsStore = new MapToolsStore();
const offlineStore = new OfflineStore();
const toastStore = new ToastStore();

describe('AppMenu review entry', () => {
	beforeEach(() => {
		modalStore.closeModal();
		adminAuthStore.canReview = false;
		proposalsStore.pendingCount = 0;
	});

	test('reviewers get a link to the review queue with the pending count', async () => {
		adminAuthStore.canReview = true;
		proposalsStore.pendingCount = 3;
		render(AppMenu, { props: { onSignOut: () => {} } });

		await fireEvent.click(screen.getByRole('button', { name: /app menu/i }));

		const reviewLink = screen.getByRole('link', { name: /review suggested edits/i });
		expect(reviewLink).toBeVisible();
		expect(reviewLink.textContent).toContain('3');
		expect(reviewLink.getAttribute('href')).toBe('/map/admin/suggestions');
	});

	test('non-reviewers do not see the review entry', async () => {
		adminAuthStore.canReview = false;
		render(AppMenu, { props: { onSignOut: () => {} } });

		await fireEvent.click(screen.getByRole('button', { name: /app menu/i }));

		expect(screen.queryByRole('link', { name: /review suggested edits/i })).toBeNull();
	});
});

describe('AppMenu editor tools entry', () => {
	beforeEach(() => {
		modalStore.closeModal();
		adminAuthStore.canPublish = false;
		adminAuthStore.canReview = false;
	});

	test('editors open the editor tools dialog', async () => {
		adminAuthStore.canPublish = true;
		render(AppMenu, { props: { onSignOut: () => {} } });
		await fireEvent.click(screen.getByRole('button', { name: /app menu/i }));
		await fireEvent.click(screen.getByRole('button', { name: /editor tools/i }));
		expect(modalStore.type).toBe('editor-tools');
	});

	test('contributors do not see editor tools', async () => {
		render(AppMenu, { props: { onSignOut: () => {} } });
		await fireEvent.click(screen.getByRole('button', { name: /app menu/i }));
		expect(screen.queryByRole('button', { name: /editor tools/i })).toBeNull();
	});
});

describe('AppMenu help entry', () => {
	beforeEach(() => {
		modalStore.closeModal();
		adminAuthStore.canReview = false;
	});

	test('Help & FAQ links to the student FAQ page', async () => {
		render(AppMenu, { props: { onSignOut: () => {} } });
		await fireEvent.click(screen.getByRole('button', { name: /app menu/i }));
		const faq = screen.getByRole('link', { name: /help & faq/i });
		expect(faq).toBeVisible();
		expect(faq).toHaveAttribute('href', '/faq');
	});

	test("'How Room TBA works' opens the landing modal on the welcome tab", async () => {
		render(AppMenu, { props: { onSignOut: () => {} } });
		await fireEvent.click(screen.getByRole('button', { name: /app menu/i }));
		await fireEvent.click(screen.getByRole('button', { name: /how room tba works/i }));
		expect(modalStore.open).toBe(true);
		expect(modalStore.type).toBe('landing');
		expect(modalStore.landingTab).toBe('welcome');
	});
});
