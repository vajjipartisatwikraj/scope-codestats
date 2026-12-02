/**
 * Saves `data` as a pretty-printed JSON file in the browser: downloadJson('high-earners.json', { ... }).
 * No request is made; the file is built from what is passed in.
 */
export function downloadJson(filename, data) {
  const url = URL.createObjectURL(new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
