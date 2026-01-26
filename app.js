const agentNodes = Array.from(document.querySelectorAll(".orbit-node"));
const agentPanels = Array.from(document.querySelectorAll(".agent-panel"));

const handoff = document.getElementById("handoff");
const handoffPath = document.getElementById("handoff-path");
const handoffLabel = document.getElementById("handoff-label");
const handoffParticles = Array.from(document.querySelectorAll(".handoff-particle"));
const handoffSvg = handoff ? handoff.querySelector("svg") : null;

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let activeAgent =
  agentNodes.find((node) => node.classList.contains("is-active"))?.dataset.agent ||
  "navigator";
let handoffSwarmFrame = null;

const callButtons = Array.from(document.querySelectorAll(".call-trigger"));
const endCallButtons = Array.from(document.querySelectorAll(".end-call"));
const bgVideo = document.querySelector(".bg-video");
const coreNode = document.querySelector(".core-node");
let activeRoom = null;
let isConnecting = false;
let callAbortController = null;
const remoteAudioEls = new Map();

const setCoreState = (state) => {
  if (!coreNode) {
    return;
  }
  coreNode.classList.toggle("is-connecting", state === "connecting");
  coreNode.classList.toggle("is-live", state === "live");
};

const cleanupRemoteAudio = () => {
  remoteAudioEls.forEach((element) => {
    element.remove();
  });
  remoteAudioEls.clear();
};

const setCallUiState = (state) => {
  const isLive = state === "live";
  const isConnectingState = state === "connecting";
  document.body.classList.toggle("call-live", isLive);
  document.body.classList.toggle("call-connecting", isConnectingState);
  if (!isLive && !isConnectingState) {
    document.body.classList.remove("call-live", "call-connecting");
  }
  const enableEnd = isLive || isConnectingState;
  endCallButtons.forEach((button) => {
    button.disabled = !enableEnd;
  });
};

const stopCall = (statusEl) => {
  if (callAbortController) {
    callAbortController.abort();
    callAbortController = null;
  }
  if (activeRoom) {
    activeRoom.disconnect();
    activeRoom = null;
  }
  cleanupRemoteAudio();
  isConnecting = false;
  setCoreState("idle");
  setCallUiState("idle");
  setStatus(statusEl, "Call ended.");
};

const updateHandoffViewBox = () => {
  if (!handoff || !handoffSvg) {
    return;
  }
  const rect = handoff.getBoundingClientRect();
  handoffSvg.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);
};

const animateHandoffSwarm = (duration = 620) => {
  if (!handoffPath || handoffParticles.length === 0 || prefersReducedMotion.matches) {
    return;
  }

  const length = handoffPath.getTotalLength();
  const particleSize = handoffParticles[0]?.offsetWidth || 10;

  if (handoffSwarmFrame) {
    cancelAnimationFrame(handoffSwarmFrame);
  }

  const start = performance.now();
  const tick = (now) => {
    const elapsed = now - start;
    let activeCount = 0;

    handoffParticles.forEach((particle) => {
      const delay = Number.parseInt(particle.dataset.delay || "0", 10);
      const localTime = elapsed - delay;
      if (localTime < 0) {
        particle.style.opacity = "0";
        return;
      }

      const progress = Math.min(localTime / duration, 1);
      const point = handoffPath.getPointAtLength(length * progress);
      particle.style.transform = `translate(${point.x - particleSize / 2}px, ${
        point.y - particleSize / 2
      }px)`;
      particle.style.opacity = progress < 1 ? "1" : "0";

      if (progress < 1) {
        activeCount += 1;
      }
    });

    if (activeCount > 0) {
      handoffSwarmFrame = requestAnimationFrame(tick);
    }
  };

  handoffSwarmFrame = requestAnimationFrame(tick);
};

const startHandoff = (fromNode, toNode) => {
  if (!handoff || !handoffPath || !handoffSvg || !fromNode || !toNode) {
    return;
  }

  updateHandoffViewBox();
  const handoffRect = handoff.getBoundingClientRect();
  const fromRect = fromNode.getBoundingClientRect();
  const toRect = toNode.getBoundingClientRect();

  const startX = fromRect.left + fromRect.width / 2 - handoffRect.left;
  const startY = fromRect.top + fromRect.height / 2 - handoffRect.top;
  const endX = toRect.left + toRect.width / 2 - handoffRect.left;
  const endY = toRect.top + toRect.height / 2 - handoffRect.top;

  const controlX = (startX + endX) / 2;
  const controlY = Math.max(40, Math.min(startY, endY) - 160);
  const pathData = `M ${startX} ${startY} Q ${controlX} ${controlY} ${endX} ${endY}`;

  handoffPath.setAttribute("d", pathData);
  const length = handoffPath.getTotalLength();
  handoffPath.style.strokeDasharray = `${length}`;
  handoffPath.style.strokeDashoffset = `${length}`;

  const fromLabel = fromNode.querySelector(".orbit-title")?.textContent?.trim() || "Agent";
  const toLabel = toNode.querySelector(".orbit-title")?.textContent?.trim() || "Agent";
  if (handoffLabel) {
    handoffLabel.textContent = `Transfer: ${fromLabel} to ${toLabel}`;
  }

  handoff.classList.add("is-active");
  requestAnimationFrame(() => {
    handoffPath.style.strokeDashoffset = "0";
    animateHandoffSwarm();
  });

  window.setTimeout(() => {
    handoff.classList.remove("is-active");
  }, 680);
};

const setActiveAgent = (targetAgent, node) => {
  if (!targetAgent || targetAgent === activeAgent) {
    return;
  }

  const fromNode = agentNodes.find((btn) => btn.dataset.agent === activeAgent);
  const fromPanel = agentPanels.find((panel) => panel.dataset.agent === activeAgent);
  const toPanel = agentPanels.find((panel) => panel.dataset.agent === targetAgent);

  startHandoff(fromNode, node);

  agentNodes.forEach((btn) => {
    const isActive = btn === node;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-selected", isActive ? "true" : "false");
  });

  if (fromPanel) {
    fromPanel.classList.remove("is-active");
  }

  window.setTimeout(() => {
    if (fromPanel) {
      fromPanel.hidden = true;
    }
    if (toPanel) {
      toPanel.hidden = false;
      toPanel.classList.remove("is-active");
      void toPanel.offsetWidth;
      toPanel.classList.add("is-active");
    }
  }, 300);

  activeAgent = targetAgent;
};

agentNodes.forEach((node, index) => {
  node.addEventListener("click", () => {
    setActiveAgent(node.dataset.agent, node);
  });

  node.addEventListener("keydown", (event) => {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
    if (!keys.includes(event.key)) {
      return;
    }
    event.preventDefault();
    const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = (index + direction + agentNodes.length) % agentNodes.length;
    const nextNode = agentNodes[nextIndex];
    nextNode.focus();
    setActiveAgent(nextNode.dataset.agent, nextNode);
  });
});

const setStatus = (element, message, isError = false) => {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.style.color = isError ? "#b42318" : "";
};

callButtons.forEach((button) => {
  const statusId = button.dataset.status;
  const statusEl = statusId ? document.getElementById(statusId) : null;

  button.addEventListener("click", async () => {
    if (button.disabled) {
      return;
    }

    if (activeRoom || isConnecting) {
      stopCall(statusEl);
      return;
    }

    const endpoint = button.dataset.endpoint || "/api/agentic-call";
    const payload = {
      source: "portfolio",
      agent: activeAgent,
      timestamp: new Date().toISOString(),
    };

    button.disabled = true;
    button.classList.add("is-loading");
    setStatus(statusEl, "Connecting to the AI agent...");
    setCoreState("connecting");
    setCallUiState("connecting");
    isConnecting = true;
    callAbortController = new AbortController();

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: callAbortController.signal,
      });

      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      const data = await response.json();
      if (!data?.url || !data?.token) {
        throw new Error("Invalid response from call endpoint.");
      }

      const livekitClient =
        window.LivekitClient || window.LiveKit || window.LiveKitClient || null;
      if (!livekitClient?.Room) {
        throw new Error("LiveKit client not loaded.");
      }

      if (activeRoom) {
        activeRoom.disconnect();
        activeRoom = null;
        cleanupRemoteAudio();
      }

      const room = new livekitClient.Room({
        adaptiveStream: true,
        dynacast: true,
      });
      let gotRemoteAudio = false;
      let audioWaitTimer = null;

      room.on(livekitClient.RoomEvent.TrackSubscribed, (track, publication, participant) => {
        if (track.kind !== livekitClient.Track.Kind.Audio) {
          return;
        }
        gotRemoteAudio = true;
        if (audioWaitTimer) {
          window.clearTimeout(audioWaitTimer);
          audioWaitTimer = null;
        }
        const audioEl = track.attach();
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        audioEl.classList.add("remote-audio");
        document.body.appendChild(audioEl);
        audioEl.play().catch(() => {});
        remoteAudioEls.set(track.sid, audioEl);

        const name = participant?.identity ? ` (${participant.identity})` : "";
        setStatus(statusEl, `Connected. Listening to agent audio${name}.`);
      });

      room.on(livekitClient.RoomEvent.TrackUnsubscribed, (track) => {
        if (track.kind !== livekitClient.Track.Kind.Audio) {
          return;
        }
        const element = remoteAudioEls.get(track.sid);
        if (element) {
          track.detach(element);
          element.remove();
          remoteAudioEls.delete(track.sid);
        }
      });

      room.on(livekitClient.RoomEvent.Disconnected, () => {
        cleanupRemoteAudio();
        setCoreState("idle");
        setCallUiState("idle");
        setStatus(statusEl, "Call ended.");
      });

      await room.connect(data.url, data.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      activeRoom = room;
      setCoreState("live");
      setCallUiState("live");
      isConnecting = false;
      callAbortController = null;

      if (!gotRemoteAudio) {
        audioWaitTimer = window.setTimeout(() => {
          setStatus(statusEl, "Connected. Waiting for agent audio...");
        }, 3500);
      }
      setStatus(statusEl, "Connected. Mic is live.");
    } catch (error) {
      if (error.name === "AbortError") {
        setStatus(statusEl, "Call cancelled.");
      } else {
        setStatus(statusEl, "Unable to start call. Check the LiveKit API and try again.", true);
        console.error(error);
      }
      setCoreState("idle");
      setCallUiState("idle");
      isConnecting = false;
      callAbortController = null;
    } finally {
      window.setTimeout(() => {
        button.disabled = false;
        button.classList.remove("is-loading");
      }, 1000);
    }
  });
});

endCallButtons.forEach((button) => {
  const statusId = button.dataset.status;
  const statusEl = statusId ? document.getElementById(statusId) : null;
  button.addEventListener("click", () => {
    stopCall(statusEl);
  });
});

setCallUiState("idle");

updateHandoffViewBox();
window.addEventListener("resize", () => {
  updateHandoffViewBox();
});

if (bgVideo && document.body.dataset.bg === "video" && !prefersReducedMotion.matches) {
  const enableVideo = () => {
    document.body.classList.add("video-ready");
  };
  const disableVideo = () => {
    document.body.classList.remove("video-ready");
  };

  if (bgVideo.readyState >= 2) {
    enableVideo();
  } else {
    bgVideo.addEventListener("canplay", enableVideo, { once: true });
    bgVideo.addEventListener("error", disableVideo, { once: true });
  }

  const playPromise = bgVideo.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(() => {
      disableVideo();
    });
  }
}
