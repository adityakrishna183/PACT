// Only reads are retried. The server's receipt is authoritative as soon as
// an action succeeds, even when the full purchase list can't be fetched.
export function createRecordSync(readState, setData, setError) {
  let latest = 0;
  async function refresh() {
    const request = ++latest;
    try {
      const next = await readState();
      if (request !== latest) return;
      setData(next);
      setError("");
    } catch {
      if (request === latest) setError("Couldn’t refresh purchase records.");
    }
  }

  function applyReceipt(receipt) {
    setData((previous) => {
      const quotes = [...previous.quotes];
      const index = quotes.findIndex((q) => q.id === receipt.id);
      if (index === -1) quotes.unshift(receipt);
      else quotes[index] = receipt;
      return { ...previous, quotes };
    });
    return refresh();
  }

  return { refresh, applyReceipt };
}
