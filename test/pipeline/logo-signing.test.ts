import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  tables: {} as Record<string, any[]>, auth: {}, signed: [] as string[][],
  storageBucket: '', logoBucket: '', createSignedUrl: vi.fn(async (path: string) => ({ data: { signedUrl: `https://media.example.test/${path}` }, error: null })),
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
    limit: () => q,
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    single: async () => ({ data: rows[0] ?? null, error: null }),
    then: (resolve: any) => resolve({ data: rows, error: null }),
  };
  return q;
}
const bucket = {
  createSignedUrls: vi.fn(async (paths: string[], expiry: number) => {
    expect(expiry).toBe(3600);
    fake.logoBucket = fake.storageBucket;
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
  deliveredKindsByCompany: async (_sb: unknown, ids: string[]) => Object.fromEntries(ids.map(id => [id, { financials: false, valuation: false }])),
  ndaActive: (p: any) => !!p?.nda_approved_at && p.status !== 'declined' && (!p.nda_expires_at || Date.parse(p.nda_expires_at) > Date.now()),
}));
vi.mock('@/lib/profile-verification.server', () => ({ verificationsByUsers: async (_sb: any, ids: string[]) => new Map(ids.map(user_id => [user_id, { user_id, buyer_type: 'Corporate buyer', status: 'verified' }])) }));
vi.mock('@/lib/plan-access.server', () => ({ roleOf: async () => 'buyer', planAccess: async () => null, valueCap: () => null }));
vi.mock('@/lib/favourites.functions', () => ({ activeNdaIds: async () => new Set(), ndaState: () => 'approved' }));
vi.mock('@/lib/invitations.server', () => ({ invitedListingIds: async () => new Set() }));
vi.mock('@/lib/last-login.server', () => ({ startupLoginSteps: async () => new Map() }));
vi.mock('@/lib/investor-browse.functions', () => ({ loadPublicInvestors: async () => [] }));

import { listPipeline } from '../../src/lib/pipeline.functions';
import { getProfileBox } from '../../src/lib/profile-box.functions';
import { signPipelineLogos } from '../../src/lib/pipeline-logo.server';
import { loadMarketplaceTeasers } from '../../src/lib/hidden-profiles.functions';

const dealId = 'b768319b-0e70-4ed2-9366-76668bf40c02';
const active = { nda_approved_at: '2026-01-01T00:00:00Z', nda_expires_at: '2999-01-01T00:00:00Z' };
function setup(patch: Record<string, unknown> = {}) {
  fake.tables = {
    deal_pipelines: [{ id: dealId, buyer_user_id: 'me', startup_id: 'st-1', hidden_profile_id: 'hp-1', status: 'active', updated_at: '2026-01-01', ...active, ...patch }],
    startup_ownership: [{ startup_id: 'st-1', owning_agent_user_id: 'me' }], startup_users: [],
    startups: [{ id: 'st-1', startup_name: 'Seller Co', sector: 'Food', logo_url: 'seller/logo.png', city: 'Bangkok', headquarters: null, created_by: 'me', run_by: 'pitchsnack' }],
    hidden_profiles: [{ id: 'hp-1', startup_id: 'st-1', ref_no: 'PS-1', approval_status: 'live', public_image_id: 'image-1', cover_art: 'Food', live: { cover_art: 'Food' }, startups: { startup_name: 'Seller Co', sector: 'Food' } }],
    sector_images: [{ id: 'image-oldest', sector_key: 'Food', storage_path: 'food/oldest.jpg' }, { id: 'image-1', sector_key: 'Food', storage_path: 'food/picked.jpg' }],
    buyer_profiles: [{ user_id: 'me', investor_id: 'inv-1', logo_url: 'buyer/account.png', ref_no: 'INV-1', country: 'Thailand' }],
    investors: [{ id: 'inv-1', investor_name: 'Buyer Co', investor_type: 'Corporate buyer', logo_url: 'buyer/linked.png', country: 'Thailand' }],
    report_shares: [], users: [{ id: 'me', account_role: 'admin' }], user_profiles: [], financial_statements: [],
  };
}
beforeEach(() => {
  fake.signed = []; fake.storageBucket = ''; fake.logoBucket = ''; fake.createSignedUrl.mockClear(); bucket.createSignedUrls.mockClear();
  setup();
});

describe('listPipeline counterpart logos', () => {
  it('signs the linked investor profile logo for a seller, in startup-media, and attaches the real cover', async () => {
    const [row] = await listPipeline({ data: { as: 'seller', media: true } });
    expect(row?.counterparty.logoUrl).toBe('signed:buyer/linked.png');
    expect(fake.logoBucket).toBe('startup-media');
    expect(fake.signed).toEqual([['buyer/linked.png']]);
    expect(Object.values(row?.counterparty ?? {})).not.toContain('buyer/linked.png');
    expect(row?.listingCoverUrl).toBe('https://media.example.test/food/picked.jpg');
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

describe('listPipeline client logos for Group by client', () => {
  // Two clients on each tab: st-1/st-2 for the seller, inv-1/inv-2 for the buyer; only the first of each has a logo.
  function twoClients() {
    const t = fake.tables;
    t['deal_pipelines'] = [
      { id: dealId, buyer_user_id: 'me', investor_id: 'inv-1', startup_id: 'st-1', hidden_profile_id: 'hp-1', status: 'active', updated_at: '2026-01-02', ...active },
      { id: 'deal-2', buyer_user_id: 'me', investor_id: 'inv-2', startup_id: 'st-2', hidden_profile_id: 'hp-2', status: 'active', updated_at: '2026-01-01', ...active },
      { id: 'deal-3', buyer_user_id: 'me', investor_id: 'inv-1', startup_id: 'st-2', hidden_profile_id: 'hp-2', status: 'active', updated_at: '2026-01-01', ...active },
    ];
    t['startup_ownership']!.push({ startup_id: 'st-2', owning_agent_user_id: 'me' });
    t['startups']!.push({ id: 'st-2', startup_name: 'No Logo Co', sector: 'Food', logo_url: null, city: 'Bangkok', headquarters: null, created_by: 'me', run_by: 'pitchsnack' });
    t['hidden_profiles']!.push({ id: 'hp-2', startup_id: 'st-2', ref_no: 'PS-2', approval_status: 'live', public_image_id: null, cover_art: 'Food', live: {} });
    t['buyer_profiles']!.push({ user_id: 'me', investor_id: 'inv-2', is_primary: false, logo_url: null, ref_no: 'INV-2', country: 'Thailand' });
    t['investors']!.push({ id: 'inv-2', investor_name: 'Second Fund', investor_type: 'Family office', logo_url: null, country: 'Thailand' });
  }
  const clientsOf = (rows: Awaited<ReturnType<typeof listPipeline>>) =>
    Object.fromEntries(rows.map(r => [r.ownClient?.id, r.ownClient?.logoUrl ?? null]));

  it('Seller tab: signs every business logo with the counterpart logos in one request', async () => {
    twoClients();
    const rows = await listPipeline({ data: { as: 'seller' } });
    expect(bucket.createSignedUrls).toHaveBeenCalledTimes(1);
    expect(fake.signed[0]).toEqual(expect.arrayContaining(['seller/logo.png', 'buyer/linked.png']));
    expect(fake.createSignedUrl).not.toHaveBeenCalled();
    expect(clientsOf(rows)).toEqual({ 'st-1': 'signed:seller/logo.png', 'st-2': null });
    expect(JSON.stringify(rows.map(r => r.ownClient))).not.toContain('"seller/logo.png"');
  });

  it('Buyer tab: signs every investor profile logo with the counterpart logos in one request', async () => {
    twoClients();
    const rows = await listPipeline({ data: { as: 'buyer' } });
    expect(bucket.createSignedUrls).toHaveBeenCalledTimes(1);
    expect(fake.signed[0]).toEqual(expect.arrayContaining(['buyer/linked.png', 'seller/logo.png']));
    expect(fake.createSignedUrl).not.toHaveBeenCalled();
    expect(clientsOf(rows)).toEqual({ 'inv-1': 'signed:buyer/linked.png', 'inv-2': null });
    expect(rows.find(r => r.ownClient?.id === 'inv-2')?.ownClient?.type).toBe('Family office');
    expect(JSON.stringify(rows.map(r => r.ownClient))).not.toContain('"buyer/linked.png"');
  });

  it('keeps the own logo when the other side is still hidden', async () => {
    twoClients();
    for (const d of fake.tables['deal_pipelines']!) Object.assign(d, { nda_approved_at: null, nda_expires_at: null });
    const rows = await listPipeline({ data: { as: 'seller' } });
    expect(fake.signed).toEqual([['seller/logo.png']]);
    expect(rows.every(r => (r.counterparty.logoUrl ?? null) === null)).toBe(true);
    expect(clientsOf(rows)['st-1']).toBe('signed:seller/logo.png');
  });

  it('signs no client logo for an account with one client, as before', async () => {
    const [row] = await listPipeline({ data: { as: 'seller' } });
    expect(fake.signed).toEqual([['buyer/linked.png']]);
    expect(row?.ownClient?.logoUrl ?? null).toBeNull();
  });
});

describe('Pipeline and Browse cover parity', () => {
  it.each(['seller', 'buyer'] as const)('uses the same picked picture and Managed by rule for %s Grid', async as => {
    const [browse] = await loadMarketplaceTeasers({ excludeNda: false }, 'me');
    const [grid] = await listPipeline({ data: { as, media: true } });
    expect(browse?.listing.coverUrl).toBe('https://media.example.test/food/picked.jpg');
    expect(grid?.listingCoverUrl).toBe(browse?.listing.coverUrl);
    expect(grid?.listingPublicImageId).toBe(browse?.listing.publicImageId);
    expect(browse?.listing.managed).toBe(true);
    expect(grid?.listingManaged).toBe(browse?.listing.managed);
  });

  it('uses the same oldest sector picture when no picture was picked', async () => {
    const hp = fake.tables['hidden_profiles']?.[0];
    if (!hp) throw new Error('Missing listing fixture');
    hp.public_image_id = null;
    const [browse] = await loadMarketplaceTeasers({ excludeNda: false }, 'me');
    const [grid] = await listPipeline({ data: { as: 'buyer', media: true } });
    expect(browse?.listing.coverUrl).toBe('https://media.example.test/food/oldest.jpg');
    expect(grid?.listingCoverUrl).toBe(browse?.listing.coverUrl);
  });

  it('shows neither a picture nor Managed by when Browse has neither', async () => {
    fake.tables['sector_images'] = [];
    fake.tables['users'] = [{ id: 'me', account_role: 'seller' }];
    // Not Managed by PitchSnack: the seller is the business's own member.
    fake.tables['startups']![0]!.run_by = 'owner';
    fake.tables['startup_users'] = [{ startup_id: 'st-1', user_id: 'me', role: 'Founder' }];
    const [browse] = await loadMarketplaceTeasers({ excludeNda: false }, 'me');
    const [grid] = await listPipeline({ data: { as: 'seller', media: true } });
    expect(browse?.listing.coverUrl).toBeNull();
    expect(grid?.listingCoverUrl).toBeNull();
    expect(browse?.listing.managed).toBe(false);
    expect(grid?.listingManaged).toBe(false);
  });
});

describe('getProfileBox logos', () => {
  it('returns the signed linked-investor URL to the seller, never its raw path', async () => {
    setup({ investor_id: 'inv-1' });
    fake.tables.buyer_profiles = [{ ...fake.tables.buyer_profiles?.[0], is_primary: true }];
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
