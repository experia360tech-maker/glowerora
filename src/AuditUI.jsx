import { useState } from 'react';

export const panel = 'bg-white rounded-3xl border border-blush p-5 sm:p-6 space-y-4';
export const primary = 'px-5 py-2.5 rounded-full bg-plum text-white text-xs font-semibold disabled:opacity-50';
export const secondary = 'px-4 py-2 rounded-full border border-blush text-plum text-xs font-semibold';
export const field = 'block w-full min-w-0 px-3 py-2 rounded-xl bg-blush/40 text-sm';

export function Field({ label, children, ...props }) {
  const required = Boolean(props.required || children?.props?.required);
  return <label className="block min-w-0 space-y-1 text-xs font-medium">
    <span>{label}{required && <> <span className="text-red-600" aria-hidden="true">*</span><span className="sr-only"> (required)</span></>}</span>
    {children || <input className={field} aria-required={required || undefined} {...props} />}
  </label>;
}

export function PasswordFields({ confirm = false }) {
  const [visible, setVisible] = useState(false);
  return <>
    <Field label="Password" name="password" type={visible ? 'text' : 'password'} minLength={8} required autoComplete={confirm ? 'new-password' : 'current-password'} />
    {confirm && <Field label="Confirm password" name="confirmation" type={visible ? 'text' : 'password'} minLength={8} required autoComplete="new-password" />}
    <label className="flex gap-2 text-xs"><input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)} /> Show password</label>
  </>;
}

export function AuthScreen({ role, mode, go, login, register, categories = [] }) {
  const [error, setError] = useState('');
  const vendor = role === 'Vendor';
  const customer = role === 'Customer';
  const signup = mode === 'register';
  const reset = mode === 'reset-password';
  const recovery = mode === 'forgot-password';
  const success = mode === 'registered';
  const title = signup ? role + ' registration' : reset ? 'Reset password' : recovery ? 'Forgot password' : success ? 'Registration submitted' : mode === 'password-updated' ? 'Password reset complete' : role + ' login';

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if ((signup || reset) && values.password !== values.confirmation) {
      setError('Passwords must match.');
      return;
    }
    if (signup) {
      const { password, confirmation, terms, bankAccount, bankCode, gst, pan, ...profile } = values;
      const failure = await register({
        ...profile,
        password,
        documentName: profile.document?.name,
        bankEnding: bankAccount?.slice(-4),
      });
      if (failure) setError(failure);
      else go('registered');
    } else if (recovery) {
      const failure = await login(values.identity.trim(), '', Boolean(values.remember), 'recovery');
      if (failure) setError(failure);
      else setError('If the account exists, password reset instructions have been sent.');
    } else if (reset) {
      const failure = await login(values.email.trim(), values.password, false, 'reset', values.token.trim());
      if (failure) setError(failure);
      else go('password-updated');
    } else {
      const failure = await login(values.identity.trim(), values.password, Boolean(values.remember), 'login');
      if (failure) setError(failure);
    }
  }

  return <div className="max-w-xl mx-auto px-4 py-12">
    <section className={panel}>
      <h1 className="font-editorial text-4xl font-bold">{title}</h1>
      <p className="text-sm text-ink/70">{success ? 'Your registration request was submitted to the marketplace API.' : 'Your account is verified by the marketplace API.'}</p>
      {(success || mode === 'password-updated') ? <><p className="text-sm text-ink/70">{success ? 'The backend accepted your registration request. You can sign in after vendor approval.' : ''}</p><button className={primary} onClick={() => go('login')}>Continue to login</button></> :
        <form onSubmit={submit} className="space-y-4">
          {signup && <>
            <Field label={vendor ? 'Owner name' : 'Full name'} name={vendor ? 'owner' : 'name'} required />
            {vendor && <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Business name" name="businessName" required />
              <Field label="Business address" name="businessAddress" required />
              <Field label="City" name="businessCity" required />
              <Field label="State" name="businessState" required />
              <Field label="Postal code" name="businessPostalCode" required />
              <Field label="Tax registration number" name="taxNumber" required />
              <p className="sm:col-span-2 text-xs text-ink/60">The API currently accepts business identity and tax number only. Document verification, bank details, store branding and pickup address are not available in its contract.</p>
            </div>}
            <Field label="Email" name="email" type="email" required />
            <Field label="Mobile number" name="phone" type="tel" pattern="[+]?[0-9 ]{7,17}" required />
          </>}
          {reset ? <><Field label="Email" name="email" type="email" required /><Field label="Reset token" name="token" required /></> : !signup && <Field label={customer ? 'Email or mobile number' : 'Email'} name="identity" type={customer ? 'text' : 'email'} pattern={customer ? '([+]?[0-9 ]{7,17})|([^ ]+@[^ ]+[.][^ ]+)' : undefined} required />}
          {!recovery && <PasswordFields confirm={signup || reset} />}
          {signup && <label className="flex gap-2 text-xs"><input name="terms" type="checkbox" required /> I accept the terms and conditions for this demo.</label>}
          {mode === 'login' && customer && <label className="flex gap-2 text-xs"><input name="remember" type="checkbox" /> Remember me</label>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <p className="text-[11px] text-ink/60">Fields marked with <span className="text-red-600">*</span> are required.</p>
          <button className={primary}>{signup ? 'Submit registration' : reset ? 'Reset password' : recovery ? 'Continue to demo reset' : 'Sign in'}</button>
        </form>}
      <nav className="flex flex-wrap gap-2" aria-label={role + ' account'}>
        {mode !== 'login' && <button className={secondary} onClick={() => go('login')}>Login</button>}
        {mode === 'login' && <button className={secondary} onClick={() => go('forgot-password')}>Forgot password</button>}
        {!signup && role !== 'Admin' && <button className={secondary} onClick={() => go('register')}>Create account</button>}
        {vendor && <button className={secondary} onClick={() => go('status')}>Application status</button>}
      </nav>
    </section>
  </div>;
}

export function ProductEditor({ product, categories, brands, save, cancel }) {
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const split = value => value.split(',').map(part => part.trim()).filter(Boolean);

  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const price = Number(data.get('price'));
    const discount = data.get('discount');
    if (discount && Number(discount) >= price) {
      setError('The discount price must be lower than the regular price.');
      return;
    }
    const files = data.getAll('images').filter(file => file.size);
    if (files.length > 4 || files.some(file => !file.type.startsWith('image/') || file.size > 250000)) {
      setError('Choose up to four images under 250 KB each for the demo catalog.');
      return;
    }
    setReading(true);
    try {
      const images = await Promise.all(files.map(file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      })));
      save({
        name: data.get('name').trim(),
        description: data.get('description').trim(),
        category: data.get('category'),
        brand: data.get('brand') || product?.brand,
        originalPrice: price,
        price: discount ? Number(discount) : price,
        stock: Number(data.get('stock')),
        sizes: split(data.get('sizes')),
        shades: split(data.get('colors')).map(name => product?.shades?.find(shade => shade.name === name) || { name, hex: '#D6A6B7' }),
        subCategories: split(data.get('subcategories')),
        active: data.get('active') === 'Active',
        ...(images.length && { images }),
      });
    } catch {
      setError('Unable to read the selected images.');
    } finally {
      setReading(false);
    }
  }

  return <form className={panel} onSubmit={submit}>
    <h2 className="font-editorial text-2xl font-bold">{product ? 'Edit product' : 'Add product'}</h2>
    <div className="grid sm:grid-cols-2 gap-3">
      <Field label="Product name" name="name" defaultValue={product?.name} pattern=".*\S.*" required />
      <Field label="Category"><select name="category" className={field} defaultValue={product?.category}>{categories.map(category => <option key={category}>{category}</option>)}</select></Field>
      {brands && <Field label="Brand"><select name="brand" className={field} defaultValue={product?.brand}>{brands.map(brand => <option key={brand}>{brand}</option>)}</select></Field>}
      <Field label="Regular price" name="price" type="number" min="0.01" step="0.01" defaultValue={product?.originalPrice} required />
      <Field label="Discount price" name="discount" type="number" min="0.01" step="0.01" defaultValue={product?.price < product?.originalPrice ? product.price : ''} />
      <Field label="Stock quantity" name="stock" type="number" min="0" defaultValue={product?.stock ?? 0} required />
      <Field label="Sizes (comma separated)" name="sizes" defaultValue={product?.sizes?.join(', ') || 'Standard'} />
      <Field label="Colors (comma separated)" name="colors" defaultValue={product?.shades?.map(shade => shade.name).join(', ')} />
      <Field label="Subcategories (comma separated)" name="subcategories" defaultValue={product?.subCategories?.join(', ')} />
      <Field label="Product status"><select name="active" className={field} defaultValue={product?.active === false ? 'Draft' : 'Active'}><option>Active</option><option>Draft</option></select></Field>
    </div>
    <Field label="Description"><textarea name="description" className={field} defaultValue={product?.description} required /></Field>
    <Field label="Product images" name="images" type="file" accept="image/*" multiple />
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <p className="text-[11px] text-ink/60">Fields marked with <span className="text-red-600">*</span> are required.</p>
    <div className="flex gap-2"><button className={primary} disabled={reading}>{reading ? 'Reading images…' : 'Save product'}</button>
    {cancel && <button type="button" className={secondary} onClick={cancel}>Cancel</button>}</div>
  </form>;
}
