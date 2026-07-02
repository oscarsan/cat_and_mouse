(function () {
  const fallbackSave = {
    enabled: false,
    ready: Promise.resolve({ enabled: false }),
    loadProgress: async () => null,
    saveProgress: async () => {},
    loadLeaderboard: async () => [],
    createMultiplayerRoom: async () => {
      throw new Error("Cloud save is not ready.");
    },
    joinMultiplayerRoom: async () => {
      throw new Error("Cloud save is not ready.");
    },
    watchMultiplayerRoom: () => () => {},
    saveMultiplayerPlayer: async () => {},
    updateMultiplayerRoomLevel: async () => {},
    leaveMultiplayerRoom: async () => {},
  };

  function hasFirebaseConfig(config) {
    return Boolean(
      config &&
        config.apiKey &&
        config.authDomain &&
        config.projectId &&
        config.appId
    );
  }

  function copyProgress(progress) {
    return {
      playerName: typeof progress.playerName === "string" ? progress.playerName : "",
      completedLevels: Array.isArray(progress.completedLevels) ? progress.completedLevels.map(Boolean) : [],
      cheeseRunLevels: Array.isArray(progress.cheeseRunLevels) ? progress.cheeseRunLevels.map(Boolean) : [],
      cheeseCount: Math.max(0, Math.floor(Number(progress.cheeseCount) || 0)),
      testCheeseRemoved: true,
      ownedItems: Array.isArray(progress.ownedItems) ? [...new Set(progress.ownedItems)].map(String) : [],
      equippedItems: {
        hat: progress.equippedItems ? progress.equippedItems.hat || null : null,
        suit: progress.equippedItems ? progress.equippedItems.suit || null : null,
        jewelry: progress.equippedItems ? progress.equippedItems.jewelry || null : null,
      },
      savedAt: Date.now(),
    };
  }

  function copyLeaderboard(progress) {
    const playerName = typeof progress.playerName === "string"
      ? progress.playerName.trim().slice(0, 18)
      : "";

    return {
      playerName: playerName || "Pelaaja",
      cheeseCount: Math.max(0, Math.floor(Number(progress.cheeseCount) || 0)),
      updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    };
  }

  function sanitizeRoomCode(code) {
    return String(code || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6);
  }

  function createRoomCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let index = 0; index < 6; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  function sanitizePlayerName(name) {
    return String(name || "").replace(/\s+/g, " ").trim().slice(0, 18) || "Pelaaja";
  }

  function copyPlayerState(state) {
    return {
      playerName: sanitizePlayerName(state.playerName),
      x: Math.round((Number(state.x) || 0) * 10) / 10,
      y: Math.round((Number(state.y) || 0) * 10) / 10,
      facing: Number(state.facing) >= 0 ? 1 : -1,
      levelIndex: Math.max(0, Math.floor(Number(state.levelIndex) || 0)),
      state: typeof state.state === "string" ? state.state.slice(0, 20) : "menu",
      updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    };
  }

  const config = window.CAT_AND_MOUSE_FIREBASE_CONFIG;
  if (
    !hasFirebaseConfig(config) ||
    !window.firebase ||
    !window.firebase.auth ||
    !window.firebase.firestore
  ) {
    window.catAndMouseCloudSave = fallbackSave;
    return;
  }

  let auth;
  let db;

  try {
    const app = window.firebase.apps.length
      ? window.firebase.app()
      : window.firebase.initializeApp(config);
    auth = window.firebase.auth(app);
    db = window.firebase.firestore(app);
  } catch (error) {
    console.warn("Cloud save could not start.", error);
    window.catAndMouseCloudSave = fallbackSave;
    return;
  }

  let playerId = null;
  let readyError = null;

  const ready = auth.signInAnonymously()
    .then((credential) => {
      playerId = credential.user.uid;
      return { enabled: true, playerId };
    })
    .catch((error) => {
      readyError = error;
      console.warn("Cloud save is not ready.", error);
      return { enabled: false, error };
    });

  async function requirePlayerId() {
    await ready;
    if (!playerId) {
      throw readyError || new Error("Cloud save is not ready.");
    }
    return playerId;
  }

  async function loadProgress() {
    await ready;
    if (!playerId) {
      return null;
    }

    const snapshot = await db.collection("players").doc(playerId).get();
    if (!snapshot.exists) {
      return null;
    }

    const data = snapshot.data();
    return data && data.progress ? data.progress : null;
  }

  async function saveProgress(progress) {
    await ready;
    if (!playerId) {
      return;
    }

    await db.collection("players").doc(playerId).set({
      playerName: typeof progress.playerName === "string" ? progress.playerName : "",
      progress: copyProgress(progress),
      updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    try {
      await db.collection("leaderboard").doc(playerId).set(copyLeaderboard(progress), { merge: true });
    } catch (error) {
      console.warn("Leaderboard save failed.", error);
    }
  }

  async function loadLeaderboard() {
    await ready;
    if (!playerId) {
      return [];
    }

    const snapshot = await db.collection("leaderboard")
      .orderBy("cheeseCount", "desc")
      .limit(10)
      .get();

    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        playerName: typeof data.playerName === "string" ? data.playerName : "Pelaaja",
        cheeseCount: Math.max(0, Math.floor(Number(data.cheeseCount) || 0)),
      };
    });
  }

  async function createMultiplayerRoom(options) {
    await requirePlayerId();

    let code = createRoomCode();
    let roomRef = db.collection("rooms").doc(code);
    let snapshot = await roomRef.get();
    for (let attempt = 0; snapshot.exists && attempt < 6; attempt += 1) {
      code = createRoomCode();
      roomRef = db.collection("rooms").doc(code);
      snapshot = await roomRef.get();
    }
    if (snapshot.exists) {
      throw new Error("Could not create a room code.");
    }

    const levelIndex = Math.max(0, Math.floor(Number(options.levelIndex) || 0));
    await roomRef.set({
      code,
      createdBy: playerId,
      levelIndex,
      createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    });

    await saveMultiplayerPlayer(code, {
      playerName: options.playerName,
      x: options.x,
      y: options.y,
      facing: options.facing,
      levelIndex,
      state: "room",
    });

    return { code, playerId, levelIndex, isOwner: true };
  }

  async function joinMultiplayerRoom(code, options) {
    await requirePlayerId();

    const roomCode = sanitizeRoomCode(code);
    const roomRef = db.collection("rooms").doc(roomCode);
    const snapshot = await roomRef.get();
    if (!snapshot.exists) {
      throw new Error("Room not found.");
    }

    const room = snapshot.data();
    const levelIndex = Math.max(0, Math.floor(Number(room.levelIndex) || 0));
    await saveMultiplayerPlayer(roomCode, {
      playerName: options.playerName,
      x: options.x,
      y: options.y,
      facing: options.facing,
      levelIndex,
      state: "room",
    });

    return { code: roomCode, playerId, levelIndex, isOwner: room.createdBy === playerId };
  }

  function watchMultiplayerRoom(code, onChange, onError) {
    const roomCode = sanitizeRoomCode(code);
    const roomRef = db.collection("rooms").doc(roomCode);
    const playersRef = roomRef.collection("players");
    let roomData = null;
    let players = [];

    function emit() {
      onChange({
        room: roomData,
        players,
        playerId,
      });
    }

    const unsubscribeRoom = roomRef.onSnapshot((snapshot) => {
      roomData = snapshot.exists ? { code: roomCode, ...snapshot.data() } : null;
      emit();
    }, onError);

    const unsubscribePlayers = playersRef.onSnapshot((snapshot) => {
      players = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      emit();
    }, onError);

    return () => {
      unsubscribeRoom();
      unsubscribePlayers();
    };
  }

  async function saveMultiplayerPlayer(code, state) {
    await ready;
    if (!playerId) {
      return;
    }

    const roomCode = sanitizeRoomCode(code);
    await db.collection("rooms").doc(roomCode).collection("players").doc(playerId)
      .set(copyPlayerState(state), { merge: true });
  }

  async function updateMultiplayerRoomLevel(code, levelIndex) {
    await ready;
    if (!playerId) {
      return;
    }

    await db.collection("rooms").doc(sanitizeRoomCode(code)).set({
      levelIndex: Math.max(0, Math.floor(Number(levelIndex) || 0)),
      updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  }

  async function leaveMultiplayerRoom(code) {
    await ready;
    if (!playerId) {
      return;
    }

    await db.collection("rooms").doc(sanitizeRoomCode(code)).collection("players").doc(playerId).delete();
  }

  window.catAndMouseCloudSave = {
    enabled: true,
    ready,
    loadProgress,
    saveProgress,
    loadLeaderboard,
    createMultiplayerRoom,
    joinMultiplayerRoom,
    watchMultiplayerRoom,
    saveMultiplayerPlayer,
    updateMultiplayerRoomLevel,
    leaveMultiplayerRoom,
  };
})();
