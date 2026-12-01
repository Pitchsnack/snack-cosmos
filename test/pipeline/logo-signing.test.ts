import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  tables: {} as Record<string, any[]>, auth: {}, signed: [] as string[][],
  storageBucket: '', createSignedUrl: vi.fn(),
}));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let parse = (value: unknown): any => value;
  const builder = { middleware: (middlewares: unknown[]) => { expect(middlewares).toContain(fake.auth); return builder; }, inputValidator: (fn: typeof parse) => { parse = fn; return builder; }, handler: (fn: any) => (args: any) => fn({ data: parse(args?.data), context: { userId: 'me' } }) };
  return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: fake.auth }));
function query(table: string) {
  let rows = fake.tables[table] ?? [];
  const q: any = {
    select: () => q,
    eq: (key: string, value: unknown) => { rows = rows.filter(row => row[key] === value); return q; },
    in: (key: string, values: unknown[]) => { rows = rows.filter(row => values.includes(row[key])); return q; },
    not: () => { rows = rows.filter(row => !['declined', 'withdrawn'].includes(row.status)); return q; },
    order: () => q,
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    single: async () => ({ data: rows[0] ?? null, error: null }),
    then: (resolve: any) => resolve({ data: rows, error: null }),
  };
  return q;
}
const bucket = {
  createSignedUrls: vi.fn(async (paths: string[], expiry: number) => {
    expect(expiry).toBe(3600);
    fake.signed.push([...paths]);
    return { data: paths.map(path => ({ path, signedUrl: `signed:${path}` })) };
  }),
  createSignedUrl: fake.createSignedUrl,
};
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  from: query,
  storage: { from: (name: string) => { fake.storageBucket = name; return bucket; } },
  rpc: async () => ({ data: [] }),
} }));
vi.mock('@/lib/workspace-scope.server', () => ({ scopeStartupIds: async (_user: string, ids: string[]) => ids }));
vi.mock('@/lib/report-shares.server', () => ({
  deliveredKinds: async () => ({ financials: false, valuation: false }),
  ndaActive: (p: any) => !!p?.nda_approved_at && p.status !== 'declined' && (!p.nda_expires_at || Date.parse(p.nda_expires_at) > Date.now()),
}));
vi.mock('@/lib/profile-verification.server', () => ({ verificationsByUsers: async (_sb: any, ids: string[]) => new Map(ids.map(user_id => [user_id, { user_id, buyer_type: 'Corporate buyer', status: 'verified' }])) }));
vi.mock('@/lib/managed.server', () => ({ managedStartupIds: async () => new Set(['st-1']) }));
vi.mock('@/lib/cover-urls.server', () => ({ sectorCoverResolver: async () => async (sector: string) => `cover:${sector}` }));
vi.mock('@/lib/investor-browse.functions', () => ({ loadPublicInvestors: async () => [] }));

import { listPipeline } from '../../src/lib/pipeline.functions';
import { getProfileBox } from '../../src/lib/profile-box.functions';
import { signPipelineLogos } from '../../src/lib/pipeline-logo.server';

const dealId = 'b768319b-0e70-4ed2-9366-76668bf40c02';
const active = { nda_approved_at: '2026-01-01T00:00:00Z', nda_expires_at: '2999-01-01T00:00:00Z' };
function setup(patch: Record<string, unknown> = {}) {
  fake.tables = {
    deal_pipelines: [{ id: dealId, buyer_user_id: 'me', startup_id: 'st-1', hidden_profile_id: 'hp-1', status: 'active', updated_at: '2026-01-01', ...active, ...patch }],
    startup_ownership: [{ startup_id: 'st-1', owning_agent_user_id: 'me' }], startup_users: [],
    startups: [{ id: 'st-1', startup_name: 'Seller Co', sector: 'Food', logo_url: 'seller/logo.png', city: 'Bangkok', headquarters: null }],
    hidden_profiles: [{ id: 'hp-1', startup_id: 'st-1', ref_no: 'PS-1', public_image_id: 'image-1', cover_art: 'Food', live: { cover_art: 'Food' } }],
    buyer_profiles: [{ user_id: 'me', investor_id: 'inv-1', logo_url: 'buyer/account.png', ref_no: 'INV-1', country: 'Thailand' }],
    investors: [{ id: 'inv-1', investor_name: 'Buyer Co', investor_type: 'Corporate buyer', logo_url: 'buyer/linked.png', country: 'Thailand' }],
    report_shares: [], users: [], user_profiles: [],
  };
}
beforeEach(() => {
  fake.signed = []; fake.storageBucket = ''; fake.createSignedUrl.mockClear(); bucket.createSignedUrls.mockClear();
  setup();
});

describe('listPipeline counterpart logos', () => {
  it('signs the linked investor profile logo for a seller, in startup-media, and attaches the real cover', async () => {
    const [row] = await listPipeline({ data: { as: 'seller', media: true } });
    expect(row?.counterparty.logoUrl).toBe('signed:buyer/linked.png');
    expect(fake.storageBucket).toBe('startup-media');
    expect(fake.signed).toEqual([['buyer/linked.png']]);
    expect(fake.createSignedUrl).not.toHaveBeenCalled();
    expect(Object.values(row?.counterparty ?? {})).not.toContain('buyer/linked.png');
    expect(row?.listingCoverUrl).toBe('cover:Food');
    expect(row?.listingManaged).toBe(true);
    expect(row?.listingCity).toBe('Bangkok, Thailand');
  });

  it('signs the company logo for a buyer', async () => {
    const [row] = await listPipeline({ data: { as: 'buyer' } });
    expect(row?.counterparty.logoUrl).toBe('signed:seller/logo.png');
    expect(fake.signed).toEqual([['seller/logo.png']]);
  });

  it('uses the buyer account logo only when no investor profile is linked', async () => {
    fake.tables.buyer_profiles = [{ user_id: 'me', investor_id: null, logo_url: 'buyer/account.png', ref_no: 'INV-1', country: 'Thailand' }];
    const [row] = await listPipeline({ data: { as: 'seller' } });
    expect(row?.counterparty.logoUrl).toBe('signed:buyer/account.png');
  });

  it('does not fall back to the account logo when a linked investor has no logo', async () => {
    fake.tables.investors = [{ id: 'inv-1', investor_name: 'Buyer Co', logo_url: null }];
    const [row] = await listPipeline({ data: { as: 'seller' } });
    expect(row?.counterparty.logoUrl).toBeNull();
    expect(bucket.createSignedUrls).not.toHaveBeenCalled();
  });

  it.each([
    ['before approval', { nda_approved_at: null, nda_expires_at: null }],
    ['after expiry', { nda_expires_at: '2000-01-01T00:00:00Z' }],
    ['when declined', { status: 'declined' }],
  ])('returns no logo URL or storage path %s', async (_name, patch) => {
    setup(patch);
    const [row] = await listPipeline({ data: { as: 'seller' } });
    expect(row?.counterparty.logoUrl ?? null).toBeNull();
    expect(JSON.stringify(row ?? {})).not.toContain('buyer/linked.png');
    expect(bucket.createSignedUrls).not.toHaveBeenCalled();
  });

  it('batches all original logo paths into one request and never requests a transform', async () => {
    const result = await signPipelineLogos(bucket, ['a.png', 'a.png', 'b.png']);
    expect(result).toEqual({ 'a.png': 'signed:a.png', 'b.png': 'signed:b.png' });
    expect(fake.signed).toEqual([['a.png', 'b.png']]);
    expect(fake.createSignedUrl).not.toHaveBeenCalled();
  });
});

describe('getProfileBox logos', () => {
  it('returns the signed linked-investor URL to the seller, never its raw path', async () => {
    const box = await getProfileBox({ data: { id: dealId, as: 'seller' } });
    expect(box.kind).toBe('private');
    if (box.kind !== 'private') throw new Error('Expected private profile');
    expect(box.org.logoUrl).toBe('signed:buyer/linked.png');
    expect(Object.values(box.org)).not.toContain('buyer/linked.png');
  });

  it('returns the signed company URL to the buyer, never its raw path', async () => {
    const box = await getProfileBox({ data: { id: dealId, as: 'buyer' } });
    expect(box.kind).toBe('private');
    if (box.kind !== 'private') throw new Error('Expected private profile');
    expect(box.org.logoUrl).toBe('signed:seller/logo.png');
    expect(Object.values(box.org)).not.toContain('seller/logo.png');
  });

  it('never signs or sends a logo after expiry', async () => {
    setup({ nda_expires_at: '2000-01-01T00:00:00Z' });
    const box = await getProfileBox({ data: { id: dealId, as: 'seller' } });
    expect(box.kind).toBe('public');
    expect(JSON.stringify(box)).not.toContain('logoUrl');
    expect(bucket.createSignedUrls).not.toHaveBeenCalled();
  });
});
