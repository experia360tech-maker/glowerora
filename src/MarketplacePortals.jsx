import { useEffect, useMemo, useState } from 'react';
import { api, listData, unwrap } from './api';

const panelClass = 'bg-white rounded-3xl border border-blush p-5 sm:p-6 space-y-4';
const buttonClass = 'px-4 py-2 rounded-full border border-blush text-plum text-xs font-semibold';
const primaryClass = 'px-5 py-2.5 rounded-full bg-plum text-white text-xs font-semibold disabled:opacity-50';
const inputClass = 'block w-full min-w-0 px-3 py-2 rounded-xl bg-blush/40 text-sm';

function useRemote(path, panel, dependencies = []) {
  const [result, setResult] = useState({ loading: true, error: '', data: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult({ loading: true, error: '', data: null });
    api(path, { panel, auth: Boolean(panel), signal: controller.signal })
      .then(data => setResult({ loading: false, error: '', data }))
      .catch(error => { if (!controller.signal.aborted) setResult({ loading: false, error: error.message, data: null }); });
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, panel, version, ...dependencies]);
  return { ...result, refresh: () => setVersion(value => value + 1) };
}

function LoadingOrError({ loading, error }) {
  if (loading) return <p role="status" className={panelClass}>Loading live API data…</p>;
  if (error) return <p role="alert" className={`${panelClass} text-red-800`}>API request failed: {error}</p>;
  return null;
}

function valueLabel(value) {
  if (value == null || typeof value !== 'object') return String(value ?? '—');
  if (Array.isArray(value)) return `${value.length} items`;
  return value.name || value.business_name || value.order_number || value.email || JSON.stringify(value);
}

function ResourceList({ rows, titleFor, details = true, actions }) {
  if (!rows.length) return <section className={panelClass}><h2 className="font-editorial text-2xl font-bold">No records found</h2><p>There is no matching API data for this view.</p></section>;
  return <div className="space-y-3">{rows.map((row, index) => <article key={row.id ?? index} className={panelClass}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="font-semibold">{titleFor(row)}</h3><p className="text-xs text-ink/60">ID {row.id ?? '—'} · {row.status || row.approval_status || row.is_active === false ? (row.status || row.approval_status || 'Inactive') : 'Active'}</p></div>
      {actions?.(row)}
    </div>
    {details && <details><summary className="cursor-pointer text-xs text-plum">View API record</summary><dl className="mt-3 grid sm:grid-cols-2 gap-2 text-xs">{Object.entries(row).map(([key, value]) => <div key={key} className="min-w-0"><dt className="font-semibold">{key.replaceAll('_', ' ')}</dt><dd className="break-words text-ink/70">{valueLabel(value)}</dd></div>)}</dl></details>}
  </article>)}</div>;
}

const tableColumns = {
  vendors: [['Vendor', row => row.business_name || row.name || '—'], ['Email', row => row.email || row.contact_email || '—'], ['Phone', row => row.phone || row.business_phone || '—'], ['Status', row => row.status || row.approval_status || (row.is_active === false ? 'Inactive' : 'Active')], ['Joined', row => row.created_at ? new Date(row.created_at).toLocaleDateString() : '—']],
  products: [['Product', row => row.name || '—'], ['Category', row => row.category?.name || row.category_name || '—'], ['Vendor', row => row.vendor?.business_name || row.vendor?.name || row.vendor_name || '—'], ['Price', row => row.price == null ? '—' : `₹${Number(row.price).toLocaleString('en-IN')}`], ['Stock', row => row.stock ?? row.quantity ?? '—'], ['Status', row => row.status || row.approval_status || (row.is_active === false ? 'Inactive' : 'Active')]],
  orders: [['Order', row => row.order_number || `#${row.id ?? '—'}`], ['Customer', row => row.customer?.full_name || row.customer?.name || row.customer_name || '—'], ['Date', row => row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'], ['Amount', row => row.total == null && row.grand_total == null ? '—' : `₹${Number(row.total ?? row.grand_total).toLocaleString('en-IN')}`], ['Status', row => row.status || '—']],
  customers: [['Customer', row => row.full_name || row.name || [row.first_name, row.last_name].filter(Boolean).join(' ') || '—'], ['Email', row => row.email || '—'], ['Phone', row => row.phone || '—'], ['Joined', row => row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'], ['Status', row => row.is_active === false ? 'Inactive' : row.status || 'Active']],
  returns: [['Return', row => row.return_number || row.order_number || `#${row.id ?? '—'}`], ['Customer', row => row.customer?.name || row.customer_name || '—'], ['Reason', row => row.reason || '—'], ['Requested', row => row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'], ['Status', row => row.status || '—']],
  reviews: [['Product', row => row.product?.name || row.product_name || '—'], ['Customer', row => row.customer?.name || row.customer_name || '—'], ['Rating', row => row.rating == null ? '—' : `${row.rating} / 5`], ['Review', row => row.comment || row.body || '—'], ['Status', row => row.status || '—']],
  categories: [['Category', row => row.name || '—'], ['Slug', row => row.slug || '—'], ['Products', row => row.products_count ?? row.product_count ?? '—'], ['Status', row => row.is_active === false ? 'Inactive' : row.status || 'Active']],
  coupons: [['Code', row => row.code || row.name || '—'], ['Discount', row => row.discount_value == null ? '—' : `${row.discount_value}${row.discount_type === 'percentage' ? '%' : ''}`], ['Starts', row => row.starts_at ? new Date(row.starts_at).toLocaleDateString() : '—'], ['Expires', row => row.expires_at ? new Date(row.expires_at).toLocaleDateString() : '—'], ['Status', row => row.status || (row.is_active === false ? 'Inactive' : 'Active')]],
};

function AdminResourceTable({ tab, rows, actions }) {
  const columns = tableColumns[tab] || [['Name', row => row.name || row.title || row.order_number || `Record ${row.id ?? ''}`], ['Status', row => row.status || row.approval_status || '—'], ['Created', row => row.created_at ? new Date(row.created_at).toLocaleDateString() : '—']];
  if (!rows.length) return <section className={panelClass}><h2 className="font-editorial text-2xl font-bold">No records found</h2><p>There is no matching API data for this view.</p></section>;
  return <section className={`${panelClass} overflow-hidden`}><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-blush/60 text-xs uppercase tracking-wide text-ink/70"><tr>{columns.map(([label]) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}{actions && <th className="px-4 py-3 font-semibold">Actions</th>}</tr></thead><tbody>{rows.map((row,index) => <tr key={row.id ?? index} className="border-b border-blush/80 last:border-0 hover:bg-ivory/70">{columns.map(([label, getValue]) => <td key={label} className="max-w-[300px] px-4 py-3 align-top text-ink/80">{String(getValue(row) ?? '—')}</td>)}{actions && <td className="px-4 py-3 align-top">{actions(row)}</td>}</tr>)}</tbody></table></div></section>;
}

function Stats({ data }) {
  const values = data && typeof data === 'object' ? data : {};
  const source = values.data && typeof values.data === 'object' ? values.data : values;
  const cards = Object.entries(source).filter(([, value]) => typeof value !== 'object' && value !== null).slice(0, 12);
  if (!cards.length) return <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(data, null, 2)}</pre>;
  return <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{cards.map(([label, value]) => <article key={label} className={`${panelClass} space-y-1`}><p className="text-xs capitalize text-ink/60">{label.replaceAll('_', ' ')}</p><strong className="text-plum break-words">{String(value)}</strong></article>)}</div>;
}

const adminTabs = [
  ['dashboard', 'Dashboard'], ['vendors', 'Vendors'], ['products', 'Products'], ['categories', 'Categories'],
  ['customers', 'Customers'], ['orders', 'Orders'], ['returns', 'Returns'], ['reviews', 'Reviews'], ['coupons', 'Coupons'],
  ['reports/sales', 'Sales report'], ['reports/products', 'Product report'], ['reports/inventory', 'Inventory report'],
  ['reports/vendors', 'Vendor report'], ['reports/customers', 'Customer report'],
];

function AdminDashboard({ data, onOpenTab, onRefresh }) {
  const [counts, setCounts] = useState({ products: null, vendors: null, customers: null });
  useEffect(() => {
    let active = true;
    Promise.all([
      api('/admin/products?per_page=1', { panel: 'admin' }),
      api('/admin/vendors?per_page=1', { panel: 'admin' }),
      api('/admin/customers?per_page=1', { panel: 'admin' }),
    ]).then(([products, vendors, customers]) => {
      const total = response => response?.meta?.total ?? response?.total ?? (Array.isArray(response?.data) ? response.data.length : null);
      if (active) setCounts({ products: total(products), vendors: total(vendors), customers: total(customers) });
    }).catch(() => { if (active) setCounts({ products: null, vendors: null, customers: null }); });
    return () => { active = false; };
  }, []);

  const kpis = data?.kpis || {};
  const orderStatus = data?.order_status || {};
  const series = Array.isArray(data?.sales_chart) ? data.sales_chart : [];
  const recentOrders = Array.isArray(data?.recent_orders) ? data.recent_orders : [];
  const topProducts = Array.isArray(data?.top_products) ? data.top_products : [];
  const attention = data?.attention || {};
  const money = value => {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return '—';
    try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: data?.currency || 'USD', maximumFractionDigits: 0 }).format(amount); }
    catch { return `${data?.currency || ''} ${amount.toLocaleString()}`; }
  };
  const metricCards = [
    ['Total sales', money(kpis.sales?.value), 'Marketplace revenue · 30 days', '↗'],
    ['Total orders', kpis.orders?.value ?? '—', 'Orders in selected period', '▤'],
    ['Customers', counts.customers ?? '—', 'Registered customer accounts', '♙'],
    ['Products', counts.products ?? '—', 'Marketplace listings', '◇'],
    ['Vendors', counts.vendors ?? '—', 'Seller accounts', '⌂'],
  ];
  const salesValues = series.map(row => Number(row.sales) || 0);
  const maxSales = Math.max(...salesValues, 0);
  const chartPoints = salesValues.map((value, index) => {
    const x = salesValues.length < 2 ? 250 : 12 + index * (476 / (salesValues.length - 1));
    const y = maxSales > 0 ? 146 - (value / maxSales) * 126 : 146;
    return `${x},${y}`;
  }).join(' ');
  const statusEntries = Object.entries(orderStatus).filter(([, value]) => Number(value) > 0);
  const statusTotal = statusEntries.reduce((sum, [, value]) => sum + Number(value), 0);
  const statusPalette = ['#6D3155', '#D6A6B7', '#52223F', '#EBD7E0', '#A77C91'];
  let statusCursor = 0;
  const statusGradient = statusEntries.map(([_, value], index) => {
    const start = statusCursor;
    statusCursor += Number(value) / statusTotal * 100;
    return `${statusPalette[index % statusPalette.length]} ${start}% ${statusCursor}%`;
  }).join(', ');
  const attentionRows = [
    ['Pending orders', attention.pending_orders],
    ['Pending vendor applications', attention.pending_vendor_applications],
    ['Products needing review', attention.pending_product_reviews],
    ['Low stock', attention.low_stock_products],
    ['Out of stock', attention.out_of_stock_products],
  ];

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-plum">Aaros Cart control room</p><h2 className="font-editorial text-3xl sm:text-4xl font-bold">Marketplace <span className="text-plum">Administration</span></h2><p className="mt-1 text-sm text-ink/60">Manage vendors, products, orders, customers and marketplace performance.</p></div>
      <div className="flex gap-2"><button onClick={onRefresh} className={buttonClass}>↻ Refresh</button><button onClick={() => onOpenTab('products')} className={primaryClass}>＋ Add product</button></div>
    </div>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {metricCards.map(([label, value, hint, icon]) => <article key={label} className="flex min-h-28 items-center gap-3 rounded-2xl border border-blush bg-white p-4 shadow-card">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blush text-2xl text-plum">{icon}</span><div className="min-w-0"><p className="text-xs font-medium text-ink/60">{label}</p><p className="mt-1 break-words font-editorial text-2xl font-bold text-ink">{value}</p><p className="mt-1 text-[10px] text-ink/55">{hint}</p></div>
      </article>)}
    </section>
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(270px,0.9fr)]">
      <article className={panelClass}>
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-editorial text-2xl font-bold">Sales overview</h3><p className="text-xs text-ink/60">{data?.range?.from || '—'} to {data?.range?.to || '—'}</p></div><strong className="font-editorial text-2xl text-plum">{money(kpis.sales?.value)}</strong></div>
        {series.length ? <div className="overflow-hidden"><svg viewBox="0 0 500 180" role="img" aria-label="Daily sales from the live dashboard API" className="h-52 w-full">
          {[32, 70, 108, 146].map(y => <line key={y} x1="12" x2="488" y1={y} y2={y} stroke="#F2E8ED" strokeWidth="1" />)}
          {maxSales > 0 && <polygon points={`12,146 ${chartPoints} 488,146`} fill="#F6EAF0" />}
          <polyline points={chartPoints} fill="none" stroke="#6D3155" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg><div className="flex justify-between text-[10px] text-ink/55"><span>{series[0]?.date || ''}</span><span>{series[Math.floor((series.length - 1) / 2)]?.date || ''}</span><span>{series.at(-1)?.date || ''}</span></div>{maxSales === 0 && <p className="text-center text-xs text-ink/55">No sales recorded in this period.</p>}</div> : <p className="py-16 text-center text-sm text-ink/60">No sales history is available from the API.</p>}
      </article>
      <article className={panelClass}>
        <h3 className="font-editorial text-2xl font-bold">Orders by status</h3>
        <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
          <div className="relative grid h-40 w-40 shrink-0 place-items-center rounded-full" style={{ background: statusTotal ? `conic-gradient(${statusGradient})` : '#F6EAF0' }}>
            <div className="grid h-24 w-24 place-items-center rounded-full bg-white text-center"><strong className="font-editorial text-2xl">{statusTotal}</strong><span className="text-[10px] text-ink/60">orders</span></div>
          </div>
          <div className="w-full space-y-2">{Object.entries(orderStatus).map(([label, value], index) => <div key={label} className="flex items-center justify-between gap-3 text-xs"><span className="flex items-center gap-2 capitalize"><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: statusPalette[index % statusPalette.length] }} />{label.replaceAll('_', ' ')}</span><strong>{value}</strong></div>)}</div>
        </div>
        {!statusTotal && <p className="text-center text-xs text-ink/55">No orders have been placed yet.</p>}
      </article>
    </section>
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(270px,0.9fr)]">
      <article className={panelClass}>
        <div className="flex items-center justify-between gap-3"><h3 className="font-editorial text-2xl font-bold">Recent orders</h3><button onClick={() => onOpenTab('orders')} className="text-xs font-semibold text-plum hover:underline">View orders</button></div>
        {recentOrders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead className="bg-blush/60"><tr>{['Order', 'Customer', 'Date', 'Amount', 'Status'].map(label => <th key={label} className="p-3 font-semibold">{label}</th>)}</tr></thead><tbody>{recentOrders.map(row => <tr key={row.id} className="border-b border-blush"><td className="p-3">{row.order_number || row.id}</td><td className="p-3">{row.customer?.full_name || row.customer?.name || row.customer_name || '—'}</td><td className="p-3">{row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}</td><td className="p-3">{money(row.total ?? row.grand_total)}</td><td className="p-3 capitalize">{row.status || '—'}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-blush/40 p-6 text-center text-sm text-ink/60">No recent orders in the API.</p>}
      </article>
      <article className={panelClass}>
        <div className="flex items-center justify-between gap-3"><h3 className="font-editorial text-2xl font-bold">Top products</h3><button onClick={() => onOpenTab('products')} className="text-xs font-semibold text-plum hover:underline">View products</button></div>
        {topProducts.length ? <div className="space-y-3">{topProducts.slice(0, 5).map((row, index) => <div key={row.id || index} className="flex items-center justify-between gap-3 border-b border-blush pb-2 text-sm"><span>{row.name || row.product?.name || `Product ${row.id}`}</span><strong>{row.quantity_sold ?? row.units_sold ?? row.sales ?? '—'}</strong></div>)}</div> : <p className="rounded-xl bg-blush/40 p-6 text-center text-sm text-ink/60">No product sales data is available yet.</p>}
      </article>
    </section>
    <section className={panelClass}>
      <h3 className="font-editorial text-2xl font-bold">Needs attention</h3>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">{attentionRows.map(([label, value]) => <div key={label} className="rounded-xl bg-blush/40 p-3"><p className="text-xs text-ink/65">{label}</p><strong className="mt-1 block text-lg">{value ?? '—'}</strong></div>)}</div>
    </section>
  </div>;
}

export function ApiAdminPage({ logout }) {
  const [tab, setTab] = useState('dashboard');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const path = useMemo(() => {
    if (tab === 'dashboard') return '/admin/dashboard';
    if (tab === 'vendors') return '/admin/vendors?per_page=50';
    if (tab === 'products') return '/admin/products?per_page=50';
    if (tab === 'orders') return '/admin/orders?per_page=50';
    if (tab === 'customers') return `/admin/customers?per_page=50${query ? `&search=${encodeURIComponent(query)}` : ''}`;
    if (tab === 'returns') return '/admin/returns?per_page=50';
    if (tab === 'reviews') return '/admin/reviews?per_page=50';
    if (tab === 'categories') return '/admin/categories?per_page=100';
    if (tab === 'coupons') return '/admin/coupons?per_page=50';
    return `/admin/${tab}`;
  }, [tab, query]);
  const remote = useRemote(path, 'admin');
  const data = unwrap(remote.data);
  const rows = listData(remote.data);

  async function update(endpoint, method, body, success) {
    setNotice('');
    try { await api(endpoint, { method, panel: 'admin', body }); setNotice(success); remote.refresh(); }
    catch (error) { setNotice(error.message); }
  }
  const actions = row => {
    if (tab === 'vendors' && ['pending', 'submitted'].includes(String(row.status || row.approval_status).toLowerCase())) return <div className="flex gap-2"><button className={primaryClass} onClick={() => update(`/admin/vendors/${row.id}/approve`, 'PATCH', {}, 'Vendor approved.')}>Approve</button><button className={buttonClass} onClick={() => { const reason = window.prompt('Reason for rejection'); if (reason) update(`/admin/vendors/${row.id}/reject`, 'PATCH', { reason }, 'Vendor rejected.'); }}>Reject</button></div>;
    if (tab === 'products' && ['pending', 'submitted'].includes(String(row.approval_status || row.status).toLowerCase())) return <div className="flex gap-2"><button className={primaryClass} onClick={() => update(`/admin/products/${row.id}/approve`, 'PATCH', {}, 'Product approved.')}>Approve</button><button className={buttonClass} onClick={() => { const reason = window.prompt('Reason for rejection'); if (reason) update(`/admin/products/${row.id}/reject`, 'PATCH', { reason }, 'Product rejected.'); }}>Reject</button></div>;
    if (tab === 'customers') return <button className={buttonClass} onClick={() => update(`/admin/customers/${row.id}/status`, 'PATCH', { is_active: row.is_active === false }, 'Customer status updated.')}>{row.is_active === false ? 'Reactivate' : 'Suspend'}</button>;
    if (tab === 'returns') return <div className="flex gap-2"><button className={primaryClass} onClick={() => update(`/admin/returns/${row.id}`, 'PATCH', { status: 'approved' }, 'Return approved.')}>Approve</button><button className={buttonClass} onClick={() => update(`/admin/returns/${row.id}`, 'PATCH', { status: 'rejected' }, 'Return rejected.')}>Reject</button></div>;
    if (tab === 'reviews') return <button className={buttonClass} onClick={() => update(`/admin/reviews/${row.id}/status`, 'PATCH', { status: row.status === 'published' ? 'hidden' : 'published' }, 'Review status updated.')}>{row.status === 'published' ? 'Hide' : 'Publish'}</button>;
    return null;
  };

  const selectTab = item => { setTab(item); setNotice(''); };
  const tabLabel = adminTabs.find(([key]) => key === tab)?.[1] || tab;
  const navButton = ([key, label]) => <button key={key} onClick={() => selectTab(key)} className={`w-full rounded-xl px-3 py-2.5 text-left text-sm transition ${tab === key ? 'bg-white text-plum font-semibold shadow-card' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}>{label}</button>;

  return <div className="min-h-screen bg-ivory text-ink lg:flex">
    <aside className="hidden min-h-screen w-60 shrink-0 flex-col bg-plum-dark px-4 py-5 text-white lg:flex">
      <div className="mb-8 border-b border-white/15 px-2 pb-5"><div className="font-editorial text-2xl font-bold tracking-[0.08em]">Aaros Cart</div><p className="mt-1 text-xs text-white/65">Admin workspace</p></div>
      <nav aria-label="Admin navigation" className="flex-1 space-y-1">{adminTabs.map(navButton)}</nav>
      <button onClick={logout} className="mt-6 rounded-xl border border-white/20 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/10">Sign out</button>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-blush bg-ivory/95 px-4 py-3 backdrop-blur sm:px-6">
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-plum">Marketplace administration</p><h1 className="font-editorial text-xl font-bold sm:text-2xl">{tabLabel}</h1></div>
        <button className={buttonClass} onClick={logout}>Sign out</button>
      </header>
      <nav aria-label="Admin navigation" className="flex gap-2 overflow-x-auto border-b border-blush bg-white px-3 py-2 lg:hidden">{adminTabs.map(([key, label]) => <button key={key} onClick={() => selectTab(key)} className={`shrink-0 rounded-full px-3 py-2 text-xs ${tab === key ? 'bg-plum text-white' : 'bg-blush/60 text-ink'}`}>{label}</button>)}</nav>
      <main className="mx-auto max-w-[1500px] space-y-5 p-4 sm:p-6 xl:p-8">
        {tab === 'customers' && <label className="block max-w-sm text-xs">Search customers<input className={inputClass} value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or email" /></label>}
        {notice && <p role="status" className={panelClass}>{notice}</p>}
        <LoadingOrError loading={remote.loading} error={remote.error} />
        {!remote.loading && !remote.error && tab === 'dashboard' && <AdminDashboard data={data} onOpenTab={selectTab} onRefresh={remote.refresh} />}
        {!remote.loading && !remote.error && tab.startsWith('reports/') && <AdminResourceTable tab={tab} rows={rows} />}
        {!remote.loading && !remote.error && !['dashboard'].includes(tab) && !tab.startsWith('reports/') && <AdminResourceTable tab={tab} rows={rows} actions={actions} />}
      </main>
    </div>
  </div>;
}

function VendorDashboard({ data, onOpenTab, onRefresh }) {
  const kpis = data?.kpis || data?.stats || {};
  const value = (keys, fallback = '—') => {
    for (const key of keys) {
      const found = key.split('.').reduce((obj, part) => obj?.[part], data);
      if (found !== undefined && found !== null) return typeof found === 'object' ? found.value ?? found.total ?? fallback : found;
    }
    return fallback;
  };
  const sales = value(['kpis.sales.value', 'total_sales', 'sales', 'revenue']);
  const orders = value(['kpis.orders.value', 'total_orders', 'orders_count', 'orders']);
  const customers = value(['kpis.customers.value', 'total_customers', 'customers_count']);
  const rating = value(['kpis.rating.value', 'average_rating', 'avg_rating', 'rating']);
  const series = data?.sales_chart || data?.sales_series || data?.chart || [];
  const orderRows = data?.recent_orders || data?.orders || [];
  const products = data?.top_products || data?.top_performing_products || data?.products || [];
  const salesValues = Array.isArray(series) ? series.map(row => Number(row.sales ?? row.value ?? row.total) || 0) : [];
  const maxSales = Math.max(...salesValues, 0);
  const points = salesValues.map((amount, index) => `${12 + index * (476 / Math.max(salesValues.length - 1, 1))},${146 - (maxSales ? amount / maxSales * 126 : 0)}`).join(' ');
  const money = amount => {
    const numeric = Number(amount);
    if (!Number.isFinite(numeric)) return String(amount ?? '—');
    try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: data?.currency || 'INR', maximumFractionDigits: 0 }).format(numeric); }
    catch { return `₹${numeric.toLocaleString('en-IN')}`; }
  };
  const cards = [['Total sales', money(sales), 'Sales in selected period', '↗'], ['Total orders', orders, 'Orders received', '▤'], ['Customers', customers, 'Store customers', '♙'], ['Avg. rating', rating === '—' ? rating : `${rating} ★`, 'Customer reviews', '☆']];
  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-plum">Vendor dashboard</p><h2 className="font-editorial text-3xl sm:text-4xl font-bold">Welcome back, <span className="text-plum">Your Store</span> ✨</h2><p className="mt-1 text-sm text-ink/60">Here’s how your store is performing on Aaros Cart.</p></div><button onClick={onRefresh} className={buttonClass}>↻ Refresh</button></header>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label, metric, hint, icon]) => <article key={label} className="flex min-h-28 items-center gap-3 rounded-2xl border border-blush bg-white p-4 shadow-card"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blush text-2xl text-plum">{icon}</span><div><p className="text-xs text-ink/60">{label}</p><strong className="mt-1 block font-editorial text-2xl">{metric}</strong><p className="text-[10px] text-ink/55">{hint}</p></div></article>)}</section>
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(270px,0.9fr)]">
      <article className={panelClass}><div className="flex items-start justify-between"><div><h3 className="font-editorial text-2xl font-bold">Sales overview</h3><strong className="mt-1 block font-editorial text-3xl text-plum">{money(sales)}</strong></div><button className={buttonClass}>Last 30 days⌄</button></div>{salesValues.length ? <svg viewBox="0 0 500 180" role="img" aria-label="Store sales chart" className="h-52 w-full">{[32,70,108,146].map(y => <line key={y} x1="12" x2="488" y1={y} y2={y} stroke="#F2E8ED" />)}<polygon points={`12,146 ${points} 488,146`} fill="#F6EAF0"/><polyline points={points} fill="none" stroke="#6D3155" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg> : <p className="grid h-52 place-items-center text-sm text-ink/55">Sales history will appear here when the API provides daily totals.</p>}</article>
      <article className={panelClass}><h3 className="font-editorial text-2xl font-bold">Quick actions</h3><div className="grid grid-cols-2 gap-3">{[['＋','Add product','products'],['◇','Manage products','products'],['⌁','Orders','orders'],['☆','Reviews','reviews']].map(([icon,label,tab]) => <button key={label} onClick={() => onOpenTab(tab)} className="grid min-h-24 place-items-center rounded-2xl border border-blush bg-ivory p-3 text-center text-sm font-semibold hover:border-mauve hover:bg-blush/30"><span className="text-3xl text-plum">{icon}</span>{label}</button>)}</div></article>
    </section>
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(270px,0.9fr)]"><article className={panelClass}><div className="flex items-center justify-between"><h3 className="font-editorial text-2xl font-bold">Recent orders</h3><button onClick={() => onOpenTab('orders')} className="text-xs font-semibold text-plum">View all →</button></div>{Array.isArray(orderRows) && orderRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[460px] text-left text-xs"><thead className="bg-blush/60"><tr>{['Order','Customer','Amount','Status'].map(label => <th key={label} className="p-3">{label}</th>)}</tr></thead><tbody>{orderRows.slice(0,5).map((row,index) => <tr key={row.id ?? index} className="border-b border-blush"><td className="p-3">{row.order_number || `#${row.id ?? '—'}`}</td><td className="p-3">{row.customer?.name || row.customer_name || '—'}</td><td className="p-3">{money(row.total ?? row.grand_total ?? row.amount)}</td><td className="p-3 capitalize">{row.status || '—'}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-blush/40 p-6 text-center text-sm text-ink/60">No recent orders in the API.</p>}</article>
      <article className={panelClass}><div className="flex items-center justify-between"><h3 className="font-editorial text-2xl font-bold">Top products</h3><button onClick={() => onOpenTab('products')} className="text-xs font-semibold text-plum">View all →</button></div>{Array.isArray(products) && products.length ? <div className="space-y-3">{products.slice(0,5).map((row,index) => <div key={row.id ?? index} className="flex items-center justify-between gap-3 border-b border-blush pb-2 text-sm"><span>{row.name || row.product?.name || `Product ${row.id}`}</span><strong>{row.quantity_sold ?? row.units_sold ?? row.sales ?? '—'}</strong></div>)}</div> : <p className="rounded-xl bg-blush/40 p-6 text-center text-sm text-ink/60">No product sales data is available yet.</p>}</article></section>
  </div>;
}

export function ApiVendorPage({ logout }) {
  const [tab, setTab] = useState('dashboard');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [imageFiles, setImageFiles] = useState([]);
  const [draft, setDraft] = useState({ name: '', sku: '', category_id: '', description: '', price: '', compare_at_price: '', stock: 0, is_active: true });
  const path = tab === 'dashboard' ? '/vendor/dashboard?range=30d' : tab === 'products' ? '/vendor/products?per_page=50' : tab === 'orders' ? '/vendor/orders?per_page=50' : '/vendor/reviews?per_page=50';
  const remote = useRemote(path, 'vendor');
  const rows = listData(remote.data);

  async function createProduct(event) {
    event.preventDefault(); setNotice('');
    try {
      const response = await api('/vendor/products', { method: 'POST', panel: 'vendor', body: {
        ...draft, category_id: Number(draft.category_id), price: Number(draft.price), compare_at_price: draft.compare_at_price ? Number(draft.compare_at_price) : null, stock: Number(draft.stock), is_active: Boolean(draft.is_active),
      } });
      const product = unwrap(response);
      if (imageFiles.length && product?.id) {
        const form = new FormData();
        imageFiles.slice(0, 5).forEach(file => form.append('images[]', file));
        await api(`/vendor/products/${product.id}/images`, { method: 'POST', panel: 'vendor', body: form });
      }
      setNotice('Product submitted. It will appear in the public catalog after approval.'); setFormOpen(false); remote.refresh();
    } catch (error) { setNotice(error.message); }
  }
  async function setOrderStatus(row, status) {
    try { await api(`/vendor/orders/${row.id}/status`, { method: 'PATCH', panel: 'vendor', body: { status } }); setNotice('Order status updated.'); remote.refresh(); }
    catch (error) { setNotice(error.message); }
  }
  const dashboardData = unwrap(remote.data)?.data || unwrap(remote.data);

  const vendorTabs = [['dashboard','Dashboard'],['products','Products'],['orders','Orders'],['reviews','Reviews']];
  return <div className="min-h-screen bg-ivory text-ink lg:flex fade-in">
    <aside className="hidden min-h-screen w-60 shrink-0 flex-col bg-plum-dark px-4 py-5 text-white lg:flex"><div className="mb-6 border-b border-white/15 px-2 pb-5"><div className="font-editorial text-2xl font-bold tracking-[0.08em]">Aaros Cart</div><p className="mt-1 text-xs text-white/65">Vendor workspace</p></div><div className="mb-5 rounded-2xl bg-white/10 p-3"><div className="text-sm font-semibold">Your Store</div><span className="mt-1 inline-block rounded-full bg-white/15 px-2 py-1 text-[10px]">Vendor portal</span></div><nav aria-label="Vendor navigation" className="flex-1 space-y-1">{vendorTabs.map(([key,label]) => <button key={key} onClick={() => { setTab(key); setNotice(''); }} className={`w-full rounded-xl px-3 py-2.5 text-left text-sm transition ${tab === key ? 'bg-white text-plum font-semibold shadow-card' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}>{label}</button>)}</nav><button onClick={logout} className="mt-6 rounded-xl border border-white/20 px-3 py-2.5 text-left text-sm text-white/85 hover:bg-white/10">Sign out</button></aside>
    <div className="min-w-0 flex-1"><header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-blush bg-ivory/95 px-4 py-3 backdrop-blur sm:px-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-plum">Vendor workspace</p><h1 className="font-editorial text-xl font-bold sm:text-2xl">{vendorTabs.find(([key]) => key === tab)?.[1]}</h1></div><button className={buttonClass} onClick={logout}>Sign out</button></header><nav aria-label="Vendor navigation" className="flex gap-2 overflow-x-auto border-b border-blush bg-white px-3 py-2 lg:hidden">{vendorTabs.map(([key,label]) => <button key={key} onClick={() => { setTab(key); setNotice(''); }} className={`shrink-0 rounded-full px-3 py-2 text-xs ${tab === key ? 'bg-plum text-white' : 'bg-blush/60 text-ink'}`}>{label}</button>)}</nav>
    <main className="mx-auto max-w-[1500px] space-y-5 p-4 sm:p-6 xl:p-8">{notice && <p role="status" className={panelClass}>{notice}</p>}<LoadingOrError loading={remote.loading} error={remote.error} />
    {!remote.loading && !remote.error && tab === 'dashboard' && <VendorDashboard data={dashboardData || {}} onOpenTab={item => { setTab(item); setNotice(''); }} onRefresh={remote.refresh} />}
    {!remote.loading && !remote.error && tab === 'products' && <>
      <button className={primaryClass} onClick={() => setFormOpen(value => !value)}>{formOpen ? 'Close form' : 'Add product'}</button>
      {formOpen && <form className={panelClass} onSubmit={createProduct}><h2 className="font-editorial text-2xl font-bold">New product listing</h2><div className="grid sm:grid-cols-2 gap-3">{[['name','Product name'],['sku','SKU'],['category_id','Category ID'],['price','Price'],['compare_at_price','Compare at price'],['stock','Stock']].map(([key,label]) => { const required = ['name','sku','category_id','price'].includes(key); return <label className="text-xs" key={key}>{label}{required && <> <span className="text-red-600" aria-hidden="true">*</span><span className="sr-only"> (required)</span></>}<input className={inputClass} aria-required={required || undefined} type={['price','compare_at_price','stock','category_id'].includes(key) ? 'number' : 'text'} required={required} value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })} /></label>; })}</div><p className="text-[11px] text-ink/60">Fields marked with <span className="text-red-600">*</span> are required.</p><label className="text-xs">Description<textarea className={inputClass} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label><label className="text-xs">Product images<input className={inputClass} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => setImageFiles([...event.target.files].slice(0, 5))} /></label><button className={primaryClass}>Submit for approval</button></form>}
      <AdminResourceTable tab="products" rows={rows} actions={row => <button className={buttonClass} onClick={() => { const stock = Number(window.prompt('Set stock quantity', row.stock)); if (!Number.isNaN(stock)) api(`/vendor/products/${row.id}`, { method: 'PATCH', panel: 'vendor', body: { stock } }).then(remote.refresh).catch(error => setNotice(error.message)); }}>Adjust stock</button>} />
    </>}
    {!remote.loading && !remote.error && tab === 'orders' && <AdminResourceTable tab="orders" rows={rows} actions={row => <div className="flex flex-wrap gap-2">{(row.allowed_next_statuses || ['confirmed', 'shipped', 'delivered']).map(status => <button key={status} className={buttonClass} onClick={() => setOrderStatus(row, status)}>{status}</button>)}</div>} />}
    {!remote.loading && !remote.error && tab === 'reviews' && <AdminResourceTable tab="reviews" rows={rows} />}
    </main></div>
  </div>;
}

export function ApiAccountPage({ section = 'profile', user, navigate, logout }) {
  const tabs = [
    ['profile', 'My Profile'],
    ['orders', 'My Orders'],
    ['wishlist', 'Wishlist'],
    ['addresses', 'Addresses'],
    ['returns', 'Returns'],
    ['change-password', 'Account Security'],
  ];
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [profileData, setProfileData] = useState(user || {});
  const path = section.startsWith('orders/') ? `/orders/${section.split('/')[1]}` : section === 'orders' ? '/orders?per_page=50' : section === 'addresses' ? '/addresses' : section === 'returns' ? '/returns?per_page=50' : '/auth/me';
  const remote = useRemote(path, 'website', [refreshKey]);
  const addressRemote = useRemote('/addresses', 'website', [refreshKey]);
  const rows = listData(remote.data);
  const addresses = listData(addressRemote.data);
  const userName = profileData.name || [profileData.first_name, profileData.last_name].filter(Boolean).join(' ') || profileData.email || 'Customer';
  const initials = userName.split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase();
  const refresh = () => setRefreshKey(value => value + 1);

  async function saveAddress(event) {
    event.preventDefault(); setError(''); setNotice('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const body = {
      label: values.label, full_name: values.full_name, phone: values.phone,
      address_line1: values.address_line1, address_line2: values.address_line2,
      city: values.city, state: values.state, postal_code: values.postal_code,
      country: values.country || 'India', is_default: values.is_default === 'on',
    };
    try {
      await api(editing?.id ? `/addresses/${editing.id}` : '/addresses', { method: editing?.id ? 'PUT' : 'POST', panel: 'website', body });
      setNotice('Address saved.'); setEditing(null); refresh();
    } catch (apiError) { setError(apiError.message); }
  }
  async function mutate(pathname, method, body, success) {
    setError(''); setNotice('');
    try {
      const response = await api(pathname, { method, panel: 'website', body });
      if (pathname === '/profile') {
        const updated = unwrap(response);
        setProfileData(current => ({ ...current, ...(updated?.user || updated || {}), ...(body || {}) }));
      }
      setNotice(success); refresh();
    }
    catch (apiError) { setError(apiError.message); }
  }
  const addressActions = row => <div className="flex flex-wrap gap-2">
    <button className={buttonClass} onClick={() => setEditing(row)}>Edit</button>
    {!row.is_default && <button className={buttonClass} onClick={() => mutate(`/addresses/${row.id}/default`, 'PATCH', {}, 'Default address updated.')}>Set default</button>}
    <button className={buttonClass} onClick={() => { if (window.confirm('Delete this address?')) mutate(`/addresses/${row.id}`, 'DELETE', undefined, 'Address deleted.'); }}>Delete</button>
  </div>;
  const addressCards = <>
    <LoadingOrError loading={addressRemote.loading} error={addressRemote.error} />
    {!addressRemote.loading && !addressRemote.error && !addresses.length && <p className="text-sm text-ink/60">No saved addresses yet.</p>}
    {!addressRemote.loading && !addressRemote.error && addresses.map(row => <article key={row.id} className="rounded-2xl border border-blush p-4 space-y-2">
      <div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{row.label || 'Address'} {row.is_default && <span className="ml-2 rounded-full bg-blush px-2 py-1 text-[10px] text-plum">Default</span>}</p><p className="text-sm">{row.full_name}</p><p className="text-xs text-ink/70">{[row.address_line1, row.address_line2, row.city, row.state, row.postal_code, row.country].filter(Boolean).join(', ')}</p><p className="text-xs text-ink/70">{row.phone}</p></div>{addressActions(row)}</div>
    </article>)}
  </>;
  const addressForm = editing && <form className={`${panelClass} mt-4`} onSubmit={saveAddress}><h3 className="font-editorial text-xl font-bold">{editing.id ? 'Edit address' : 'Add address'}</h3><div className="grid sm:grid-cols-2 gap-3">{[['label','Label'],['full_name','Full name'],['phone','Phone'],['address_line1','Address line 1'],['address_line2','Address line 2'],['city','City'],['state','State'],['postal_code','Postal code'],['country','Country']].map(([name,label]) => { const required = ['full_name','phone','address_line1','city','state','postal_code'].includes(name); return <label key={name} className="text-xs">{label}{required && <> <span className="text-red-600" aria-hidden="true">*</span><span className="sr-only"> (required)</span></>}<input name={name} aria-required={required || undefined} defaultValue={editing[name] || ''} className={inputClass} required={required} /></label>; })}</div><p className="text-[11px] text-ink/60">Fields marked with <span className="text-red-600">*</span> are required.</p><label className="flex gap-2 text-xs"><input type="checkbox" name="is_default" defaultChecked={Boolean(editing.is_default)} /> Make default</label><div className="flex gap-2"><button className={primaryClass}>Save address</button><button type="button" className={buttonClass} onClick={() => setEditing(null)}>Cancel</button></div></form>;

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 fade-in space-y-6">
    <header className="rounded-3xl border border-blush bg-blush/50 px-6 py-8 sm:px-9"><span className="text-xs font-semibold uppercase tracking-[0.18em] text-plum">Customer account</span><h1 className="mt-1 font-editorial text-4xl font-bold">My Profile</h1><p className="mt-1 text-sm text-ink/70">Manage your personal details, addresses and account settings.</p></header>
    {notice && <p role="status" className={`${panelClass} text-plum`}>{notice}</p>}{error && <p role="alert" className={`${panelClass} text-red-800`}>{error}</p>}
    <div className="grid lg:grid-cols-[230px_minmax(0,1fr)] gap-5 items-start">
      <aside className={`${panelClass} lg:sticky lg:top-24`}><nav aria-label="Customer account sections" className="flex flex-col gap-1">{tabs.map(([id,label]) => <button key={id} onClick={() => id === 'wishlist' ? navigate('/wishlist') : navigate(`/account/${id}`)} className={`rounded-xl px-3 py-2.5 text-left text-sm capitalize ${section === id ? 'bg-blush text-plum font-semibold' : 'hover:bg-blush/50'}`}>{label}</button>)}<div className="my-2 border-t border-blush" /><button className="rounded-xl px-3 py-2.5 text-left text-sm text-ink/50" disabled title="The API does not provide a support-ticket endpoint">Help &amp; Support · unavailable</button><button onClick={logout} className="rounded-xl px-3 py-2.5 text-left text-sm hover:bg-blush/50">Sign out</button></nav></aside>
      <main className="min-w-0 space-y-4">
        {section === 'profile' && <>
          <section className={`${panelClass} flex flex-wrap items-center gap-4 sm:gap-6`}><div aria-hidden="true" className="w-20 h-20 rounded-full border border-mauve bg-blush text-plum grid place-items-center font-editorial text-3xl font-bold">{initials}</div><div className="min-w-0 flex-1"><h2 className="font-editorial text-2xl font-bold">{userName}</h2><p className="break-words text-sm">{profileData.email}</p>{profileData.phone && <p className="mt-1 text-sm text-ink/70">{profileData.phone}</p>}</div><button className={buttonClass} onClick={() => document.getElementById('profile-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Edit profile</button></section>
          <form id="profile-form" className={panelClass} onSubmit={event => { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget)); mutate('/profile', 'PUT', { first_name: values.first_name, last_name: values.last_name, date_of_birth: values.date_of_birth || null, gender: values.gender || null }, 'Profile saved.'); }}><header><h2 className="font-editorial text-2xl font-bold">Personal information</h2><p className="text-sm text-ink/70">Keep your basic details up to date.</p></header><div className="grid sm:grid-cols-2 gap-3"><label className="text-xs font-medium">First name <span className="text-red-600">*</span><input name="first_name" required defaultValue={profileData.first_name || userName.split(' ')[0]} className={inputClass} /></label><label className="text-xs font-medium">Last name<input name="last_name" defaultValue={profileData.last_name || userName.split(' ').slice(1).join(' ')} className={inputClass} /></label><label className="text-xs font-medium">Email address <span className="text-red-600">*</span><input type="email" value={profileData.email || ''} readOnly className={`${inputClass} opacity-70`} /></label><label className="text-xs font-medium">Mobile number<input value={profileData.phone || 'Not provided'} readOnly className={`${inputClass} opacity-70`} /></label><label className="text-xs font-medium">Date of birth<input name="date_of_birth" type="date" defaultValue={profileData.date_of_birth || ''} className={inputClass} /></label><label className="text-xs font-medium">Gender<select name="gender" defaultValue={profileData.gender || ''} className={inputClass}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label></div><button className={primaryClass}>Save changes</button></form>
          <section className={panelClass}><header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-editorial text-2xl font-bold">My addresses</h2><p className="text-sm text-ink/70">Manage saved delivery addresses.</p></div><button className={primaryClass} onClick={() => { setEditing({}); document.getElementById('address-editor')?.scrollIntoView({ behavior: 'smooth' }); }}>Add new address</button></header><div className="grid md:grid-cols-2 gap-3">{addressCards}</div><div id="address-editor">{addressForm}</div><button className={buttonClass} onClick={() => navigate('/account/addresses')}>Manage all addresses</button></section>
          <section className={panelClass}><h2 className="font-editorial text-xl font-bold">Account security</h2><button className={buttonClass} onClick={() => navigate('/account/change-password')}>Change password</button><p className="mt-2 text-xs text-ink/60">Saved payment methods, notification preferences and two-factor settings are not available in the connected API.</p></section>
        </>}
        {section === 'change-password' && <form className={panelClass} onSubmit={event => { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget)); mutate('/profile/password', 'PUT', { current_password: values.current_password, password: values.password, password_confirmation: values.password_confirmation }, 'Password changed. Sign in again if this session expires.'); }}><h2 className="font-editorial text-2xl font-bold">Change password</h2>{[['current_password','Current password'],['password','New password'],['password_confirmation','Confirm new password']].map(([name,label]) => <label key={name} className="text-xs">{label} <span className="text-red-600" aria-hidden="true">*</span><span className="sr-only"> (required)</span><input name={name} type="password" minLength="8" required aria-required="true" className={inputClass} /></label>)}<p className="text-[11px] text-ink/60">Fields marked with <span className="text-red-600">*</span> are required.</p><button className={primaryClass}>Update password</button></form>}
        {section === 'addresses' && <section className={panelClass}><header className="flex flex-wrap justify-between gap-3"><div><h2 className="font-editorial text-2xl font-bold">My addresses</h2><p className="text-sm text-ink/70">Manage saved delivery addresses.</p></div><button className={primaryClass} onClick={() => setEditing({})}>Add new address</button></header><LoadingOrError loading={addressRemote.loading} error={addressRemote.error} /><div className="grid md:grid-cols-2 gap-3">{!addressRemote.loading && !addressRemote.error && addresses.map(row => <article key={row.id} className="rounded-2xl border border-blush p-4 space-y-2"><p className="font-semibold">{row.label || 'Address'} {row.is_default && <span className="ml-2 rounded-full bg-blush px-2 py-1 text-[10px] text-plum">Default</span>}</p><p className="text-sm">{row.full_name}</p><p className="text-xs text-ink/70">{[row.address_line1, row.address_line2, row.city, row.state, row.postal_code, row.country].filter(Boolean).join(', ')}</p><p className="text-xs text-ink/70">{row.phone}</p>{addressActions(row)}</article>)}</div>{!addressRemote.loading && !addressRemote.error && !addresses.length && <p className="text-sm text-ink/60">No saved addresses yet.</p>}{addressForm}</section>}
        {section === 'orders' && <section className="space-y-3"><h2 className="font-editorial text-2xl font-bold">My orders</h2><LoadingOrError loading={remote.loading} error={remote.error} />{!remote.loading && !remote.error && <ResourceList rows={rows} titleFor={row => row.order_number || `Order ${row.id}`} actions={row => { const lines = (row.vendor_orders || []).flatMap(part => part.items || []); return <div className="flex flex-wrap gap-2"><button className={buttonClass} onClick={() => navigate(`/account/orders/${row.id}`)}>Details</button>{row.can_cancel && <button className={buttonClass} onClick={() => mutate(`/orders/${row.id}/cancel`, 'POST', { reason: 'Customer request' }, 'Cancellation requested.')}>Cancel order</button>}{row.status === 'delivered' && row.payment_status === 'paid' && lines.map(line => <button key={line.id} className={buttonClass} onClick={() => { const reason = window.prompt('Return reason'); if (reason) mutate('/returns', 'POST', { order_item_id: line.id, reason }, 'Return request submitted.'); }}>Return item {line.id}</button>)}<button className={buttonClass} onClick={async () => { try { const blob = await api(`/orders/${row.id}/invoice`, { panel: 'website', response: 'blob' }); const url = URL.createObjectURL(blob); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60000); } catch (apiError) { setError(apiError.message); } }}>Invoice</button></div>; }} />}</section>}
        {section === 'returns' && <section className="space-y-3"><h2 className="font-editorial text-2xl font-bold">Returns and refunds</h2><LoadingOrError loading={remote.loading} error={remote.error} />{!remote.loading && !remote.error && <ResourceList rows={rows} titleFor={row => `Return ${row.id} · ${row.status}`} />}</section>}
        {section.startsWith('orders/') && <section className={panelClass}><h2 className="font-editorial text-2xl font-bold">Order details</h2><LoadingOrError loading={remote.loading} error={remote.error} />{!remote.loading && !remote.error && <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(dataOf(remote.data), null, 2)}</pre>}</section>}
      </main>
    </div>
  </div>;
}

function dataOf(response) { return unwrap(response); }
