const unwrapRows = value => {
  const data = value?.data ?? value;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.categories)) return data.categories;
  return [];
};

const categoryIsActive = category =>
  category?.is_active !== false && category?.is_active !== 0 && category?.active !== false && category?.active !== 0 &&
  !['inactive', 'disabled', 'hidden'].includes(String(category?.status || '').toLowerCase()) && !category?.deleted_at;

const productIsPublic = product => {
  const item = product?.product || product;
  const approval = String(item?.approval_status || item?.approval || '').toLowerCase();
  return item?.is_active !== false && item?.is_active !== 0 && item?.active !== false && item?.active !== 0 &&
    !['inactive', 'disabled', 'hidden'].includes(String(item?.status || '').toLowerCase()) &&
    !['pending', 'rejected', 'suspended'].includes(approval);
};

const categoryKey = value => String(value || '').trim().toLowerCase()
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function normalizeCategoryTree(response) {
  const rows = unwrapRows(response);
  const entries = new Map();
  const attachNested = (items, parentId = null) => {
    for (const raw of items || []) {
      if (!raw || !categoryIsActive(raw)) continue;
      const id = String(raw.id ?? raw.slug ?? categoryKey(raw.name));
      const nested = raw.children ?? raw.subcategories ?? raw.sub_categories ?? [];
      const node = {
        id,
        name: String(raw.name || '').trim(),
        slug: String(raw.slug || categoryKey(raw.name)),
        parentId: raw.parent_id == null ? parentId : String(raw.parent_id),
        children: [],
      };
      if (!node.name || entries.has(id)) continue;
      entries.set(id, node);
      attachNested(nested, id);
    }
  };
  attachNested(rows);

  // Some API responses return a flat list with parent_id instead of nesting children.
  for (const node of entries.values()) {
    if (node.parentId && entries.has(node.parentId) && !entries.get(node.parentId).children.includes(node)) {
      entries.get(node.parentId).children.push(node);
    }
  }
  return [...entries.values()].filter(node => !node.parentId || !entries.has(node.parentId));
}

export function flattenCategoryTree(tree = []) {
  const result = [];
  const visit = (nodes, ancestors = []) => {
    for (const node of nodes || []) {
      const path = [...ancestors, node];
      result.push({
        ...node,
        depth: ancestors.length,
        pathIds: path.map(item => item.id),
        pathSlugs: path.map(item => item.slug),
        pathNames: path.map(item => item.name),
      });
      visit(node.children, path);
    }
  };
  visit(tree);
  return result;
}

export function categoryForProduct(product, categories = []) {
  const item = product?.product || product;
  const raw = item?.category && typeof item.category === 'object' ? item.category : {};
  const id = item?.category_id ?? raw.id;
  const slug = item?.category_slug ?? raw.slug;
  const name = raw.name ?? item?.category_name ?? (typeof item?.category === 'string' ? item.category : '');
  return categories.find(category =>
    (id != null && category.id === String(id)) ||
    (slug && category.slug === String(slug)) ||
    (name && categoryKey(category.name) === categoryKey(name))
  ) || null;
}

export function categoriesWithProducts(tree = [], products = []) {
  const flat = flattenCategoryTree(tree);
  const counts = new Map(flat.map(category => [category.id, 0]));
  for (const product of products) {
    if (!productIsPublic(product)) continue;
    const category = categoryForProduct(product, flat);
    if (category) for (const id of category.pathIds) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const prune = nodes => (nodes || []).flatMap(node => {
    const children = prune(node.children);
    if (!counts.get(node.id)) return [];
    return [{ ...node, productCount: counts.get(node.id), children }];
  });
  return prune(tree);
}

export function getCategoryOptions(tree = []) {
  return flattenCategoryTree(tree).map(category => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    depth: category.depth,
    productCount: category.productCount || 0,
  }));
}

export function buildDepartments(tree = []) {
  const flat = flattenCategoryTree(tree);
  const labels = ['Women', 'Men', 'Kids', 'Beauty', 'Fragrance'];
  const exactNode = label => flat.find(category => categoryKey(category.name) === categoryKey(label) || categoryKey(category.slug) === categoryKey(label));
  const matchesDepartment = (label, category) => {
    const value = `${categoryKey(category.name)} ${categoryKey(category.slug)}`;
    if (label === 'Women') return /(^|\s)(women|womens|women-s|womens-)/.test(value);
    if (label === 'Men') return /(^|\s)(men|mens|men-s|mens-)/.test(value);
    if (label === 'Kids') return /(^|\s)(kid|kids|kid-s|kids-)/.test(value);
    return false;
  };
  const clothing = exactNode('Clothing');
  const fragrance = exactNode('Fragrance');
  return labels.map(label => {
    let root = exactNode(label);
    if (!root && ['Women', 'Men', 'Kids'].includes(label)) {
      const matches = flat.filter(category => matchesDepartment(label, category) &&
        (!fragrance || !category.pathIds.includes(fragrance.id)));
      return {
        label,
        root: null,
        categories: matches,
        filterValue: `@categories:${matches.map(category => category.slug).join(',')}`,
      };
    }
    if (!root && label === 'Beauty') {
      const candidates = tree.filter(node => !['clothing', 'women', 'men', 'kids', 'fragrance'].includes(categoryKey(node.name)));
      const slugs = candidates.flatMap(node => flattenCategoryTree([node]).map(category => category.slug));
      return { label, root: null, categories: candidates, filterValue: `@categories:${slugs.join(',')}` };
    }
    if (!root) return { label, root: null, categories: [], filterValue: '' };
    const rootNode = (nodes, id) => (nodes || []).find(node => node.id === id) || (nodes || []).map(node => rootNode(node.children, id)).find(Boolean);
    const nestedRoot = rootNode(tree, root.id) || root;
    return { label, root: nestedRoot, categories: nestedRoot.children?.length ? nestedRoot.children : [nestedRoot], filterValue: nestedRoot.slug };
  });
}

export function productMatchesCategory(product, category) {
  if (!category || category === 'All') return true;
  const key = String(category);
  if (key.startsWith('@categories:')) {
    const slugs = key.slice('@categories:'.length).split(',').filter(Boolean);
    return slugs.some(slug => (product.categoryPathSlugs || []).includes(slug) || product.categorySlug === slug);
  }
  return (product.categoryPathIds || []).includes(key) ||
    (product.categoryPathSlugs || []).includes(key) ||
    (product.categoryPathNames || []).some(name => categoryKey(name) === categoryKey(key)) ||
    product.categorySlug === key || String(product.categoryId || '') === key ||
    product.category === key || (product.subCategories || []).includes(key);
}
