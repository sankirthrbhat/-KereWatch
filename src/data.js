export const lakes = [
  ['Bellandur Lake', 'Bellandur'],
  ['Ulsoor Lake', 'Halasuru'],
  ['Jakkur Lake', 'Jakkur'],
  ['Agara Lake', 'HSR Layout'],
  ['Kaikondrahalli Lake', 'Sarjapur Road'],
  ['Varthur Lake', 'Varthur'],
  ['Sankey Tank', 'Sadashivanagar'],
  ['Puttenahalli Lake', 'JP Nagar']
];

export const categories = ['Waste dumping', 'Foam', 'Algal bloom', 'Damaged path', 'Sewage', 'Other'];
export const colors = ['#10ac9b', '#5498f4', '#9c7aeb', '#f5ab46', '#f47983', '#84b5c3'];
export const statuses = { open: 'Open', assigned: 'Assigned', in_progress: 'In progress', resolved: 'Resolved' };
export const roles = { citizen: 'Citizen', officer: 'Field officer', admin: 'Admin' };

export async function api(path, method = 'GET', body) {
  let response;
  try {
    response = await fetch('/api/' + path, {
      method,
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-KereWatch': '1' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new Error('Could not reach KereWatch. Check your connection and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || 'The server did not respond as expected. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export function when(iso) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + ' min ago';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.floor(hours / 24);
  if (days <= 7) return days + (days === 1 ? ' day ago' : ' days ago');
  return new Date(iso).toLocaleDateString('en-IN', { timeZone:'Asia/Kolkata', day:'numeric', month:'short', year:'numeric' });
}

export function dateLabel(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'
  }) + ' IST';
}

export function queueName(user) {
  return user?.role === 'officer' ? 'My tasks' : user?.role === 'admin' ? 'Assignments' : 'My reports';
}

export function inQueue(report, user) {
  if (user?.role === 'admin') return ['open','assigned'].includes(report.status);
  if (user?.role === 'officer') return report.assignedTo?.id === user.id && report.status !== 'resolved';
  return report.mine;
}
