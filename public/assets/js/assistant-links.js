// Only verified record links produced by the chat endpoint become workspace targets.
export function assistantLink(search) {
  const query = new URLSearchParams(search);
  const creator = query.get('creator');
  const project = query.get('project');
  const id = creator || project;
  const username = query.get('u');
  if (Boolean(creator) === Boolean(project) || !/^[a-f0-9-]{36}$/i.test(id ?? '') || !/^[a-z0-9_]{3,20}$/.test(username ?? '')) return null;
  return { type: creator ? 'creator' : 'project', id, username };
}
