import {
  getStoredProposalToken,
  loadOpenPendingProposals,
  submitEntityProposal,
  withdrawEntityProposal,
} from "./client";

type Proposal = Parameters<typeof submitEntityProposal>[0];

/**
 * Photos wait in review with a suggestion, so the server takes one only for a
 * suggestion already sent. The first send keeps the photo as it is, the
 * second names the new one; if the upload fails, the first is taken back.
 * One that was open already for the same place carries the photo instead.
 */
export async function sendPhoto(
  proposal: Proposal,
  photo: File,
): Promise<{ ok: boolean; error?: string }> {
  const open = (await loadOpenPendingProposals({ preferServer: true })).find(
    (row) =>
      row.entityType === proposal.entityType &&
      row.entityId === proposal.entityId,
  );
  let id = open?.id;
  if (id === undefined) {
    const first = await submitEntityProposal(proposal);
    if (!first.ok || !first.proposal) return first;
    id = first.proposal.id;
  }
  const proposalId = id;

  const upload = async (): Promise<{ url?: string; error?: string }> => {
    const form = new FormData();
    form.set("file", photo);
    form.set("proposalId", String(proposalId));
    const token = getStoredProposalToken(proposalId);
    if (token) form.set("proposalToken", token);
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      credentials: "same-origin",
      body: form,
    });
    const data = (await res.json().catch(() => ({}))) as {
      url?: string;
      error?: string;
    };
    if (res.ok && data.url) return { url: data.url };
    return {
      error:
        res.status === 503
          ? "Photos can’t be sent right now. Try again another day."
          : (data.error ?? "Couldn’t send the photo. Try again."),
    };
  };

  let url: string | undefined;
  try {
    const sent = await upload();
    if (!sent.url) return { ok: false, error: sent.error };
    url = sent.url;
  } finally {
    if (!url && !open) {
      await withdrawEntityProposal({ proposalId }).catch(() => {});
    }
  }
  return submitEntityProposal({
    ...proposal,
    proposalId,
    patch: { imageUrl: url },
  });
}
