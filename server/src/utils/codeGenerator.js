export const generateDocumentCode = async (Model, prefix, fieldName) => {
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^${prefix}-${year}-(\\d{4})$`);

  const latest = await Model.findOne({ [fieldName]: pattern })
    .sort({ [fieldName]: -1 })
    .select(fieldName)
    .lean();

  let nextNumber = 1;
  if (latest && latest[fieldName]) {
    const match = latest[fieldName].match(pattern);
    if (match) {
      nextNumber = parseInt(match[1], 10) + 1;
    }
  }

  return `${prefix}-${year}-${String(nextNumber).padStart(4, '0')}`;
};