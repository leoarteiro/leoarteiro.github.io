// Sends one event to one relay and waits for its OK (accepted or refused, with the reason).
export function sendToRelay(url, event, timeoutMs = 8000) {
  return new Promise((resolve) => {
    let ws;
    const end = (ok, msg) => { clearTimeout(timer); try { ws.close(); } catch {} resolve({ ok, msg }); };
    const timer = setTimeout(() => end(false, "sem resposta"), timeoutMs);
    try { ws = new WebSocket(url); } catch (e) { end(false, String(e)); return; }
    ws.onopen = () => ws.send(JSON.stringify(["EVENT", event]));
    ws.onerror = () => end(false, "falha na conexão");
    ws.onmessage = (m) => {
      let data;
      try { data = JSON.parse(m.data); } catch { return; }
      if (data[0] === "OK" && data[1] === event.id) end(data[2], data[3] || "");
    };
  });
}

// Every event matching the filter on any of the relays (deduplicated by id).
export function fetchEvents(relays, filter, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const found = new Map();
    let pending = relays.length;
    const sockets = [];
    const finish = () => { clearTimeout(timer); sockets.forEach((ws) => { try { ws.close(); } catch {} }); resolve([...found.values()]); };
    const timer = setTimeout(finish, timeoutMs);
    for (const url of relays) {
      let ws;
      try { ws = new WebSocket(url); } catch { if (--pending === 0) finish(); continue; }
      sockets.push(ws);
      let done = false;
      const once = () => { if (!done) { done = true; if (--pending === 0) finish(); } };
      ws.onopen = () => ws.send(JSON.stringify(["REQ", "q", filter]));
      ws.onerror = ws.onclose = once;
      ws.onmessage = (m) => {
        let d;
        try { d = JSON.parse(m.data); } catch { return; }
        if (d[0] === "EOSE") once();
        else if (d[0] === "EVENT" && d[2]?.id) found.set(d[2].id, d[2]);
      };
    }
  });
}
