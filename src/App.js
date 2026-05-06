import React, { useEffect, useRef, useState } from "react";

const HEX_SIZE = 30;

/* =========================
   HEX HELPERS
========================= */
function hexToPixel(q, r) {
  const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
  const y = HEX_SIZE * 3 / 2 * r;
  return { x, y };
}

function pixelToHex(x, y) {
  const q = (Math.sqrt(3)/3 * x - 1/3 * y) / HEX_SIZE;
  const r = (2/3 * y) / HEX_SIZE;
  return hexRound(q, r);
}

function hexRound(q, r) {
  let x = q;
  let z = r;
  let y = -x - z;

  let rx = Math.round(x);
  let ry = Math.round(y);
  let rz = Math.round(z);

  const x_diff = Math.abs(rx - x);
  const y_diff = Math.abs(ry - y);
  const z_diff = Math.abs(rz - z);

  if (x_diff > y_diff && x_diff > z_diff) rx = -ry - rz;
  else if (y_diff > z_diff) ry = -rx - rz;
  else rz = -rx - ry;

  return [rx, rz];
}

/* =========================
   COLORS
========================= */
const COLORS = {
  ground: "#7cfc00",
  water: "#1e90ff",
  fire: "#ff4500",
  air: "#ddd",
  cemetery: "#555",
  unit: "orange",
  building: "brown"
};

/* =========================
   DRAW HEX
========================= */
function drawHex(ctx, x, y, color) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 180 * (60 * i - 30);
    const px = x + HEX_SIZE * Math.cos(angle);
    const py = y + HEX_SIZE * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
}

function drawDot(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
}

/* =========================
   APP
========================= */
export default function App() {
  const [unitCooldowns, setUnitCooldowns] = useState({});
  const [userId, setUserId] = useState(null);
  const [userData, setUserData] = useState(null);
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [selectedUnits, setSelectedUnits] = useState([]);

  const canvasRef = useRef(null);

  /* =========================
     TAB STATE
  ========================= */
  const [tab, setTab] = useState("editor");

  /* =========================
     MAP EDITOR STATE
  ========================= */
  const [gridData, setGridData] = useState(null);
  const [hoverHex, setHoverHex] = useState(null);
  // const [unitLastActionTick, setUnitLastActionTick] = useState({});

  const [minWidth, setMinWidth] = useState(5);
  const [minHeight, setMinHeight] = useState(4);
  const [hexCount, setHexCount] = useState(30);

  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 300, y: 300 });
  const [dragging, setDragging] = useState(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  const [gameEnded, setGameEnded] = useState(false);
  /* =========================
     GAME STATE (WS)
  ========================= */
  const [gameId, setGameId] = useState(null);
  const [ws, setWs] = useState(null);
  const [gameState, setGameState] = useState(null);

  const [selectedAction, setSelectedAction] = useState(null);
  const [selectedUnit, setSelectedUnit] = useState(null);
  /* =========================
     CREATE MAP
  ========================= */
  const generateBoard = async () => {
    const res = await fetch("http://127.0.0.1:8000/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        min_width: minWidth,
        min_height: minHeight,
        hex_count: hexCount
      })
    });

    const data = await res.json();
    setGridData(data);
  };
  const login = async () => {
    const res = await fetch("http://127.0.0.1:8000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
  
    const data = await res.json();
  
    setUserId(data.user_id);
  
    // fetch user data
    const me = await fetch(`http://127.0.0.1:8000/me/${data.user_id}`);
    const user = await me.json();
  
    setUserData(user);
  };
  /* =========================
     CREATE GAME + WS
  ========================= */
  const startNewGame = async () => {

    // 🔥 CLOSE OLD WS
    if (ws) {
      ws.close();
    }
  
    // 🔥 RESET STATE
    setGameState(null);
    setGameId(null);
    setGameEnded(false);
    setSelectedUnit(null);
    setSelectedAction(null);
  
    // 🔥 CREATE NEW GAME
    const res = await fetch("http://127.0.0.1:8000/create_game", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        units: selectedUnits.map(id => ({
          user_unit_id: id
        })),
        min_width: 6,
        min_height: 6,
        hex_count: 40
      })
    });
  
    const data = await res.json();
  
    setGameId(data.game_id);
  
    // 🔥 NEW WS CONNECTION
    const socket = new WebSocket(`ws://127.0.0.1:8000/ws/${data.game_id}`);
  
    socket.onmessage = (event) => {
      setGameState(JSON.parse(event.data));
    };
  
    setWs(socket);
  };
  const createGame = startNewGame;
  // const createGame = async () => {
  //   const res = await fetch("http://127.0.0.1:8000/create_game", {
  //     method: "POST",
  //     headers: { "Content-Type": "application/json" },
  //     body: JSON.stringify({
  //       min_width: 6,
  //       min_height: 6,
  //       hex_count: 40,
  //       user_id: userId,
  //       units: selectedUnits.map(id => ({
  //         user_unit_id: id
  //       }))
  //     })
  //   });

  //   const data = await res.json();
  //   setGameId(data.game_id);

  //   const socket = new WebSocket(`ws://127.0.0.1:8000/ws/${data.game_id}`);

  //   socket.onmessage = (event) => {
  //     setGameState(JSON.parse(event.data));
  //   };

  //   setWs(socket);
  // };

  /* =========================
     SEND ACTION
  ========================= */
  const sendAction = (type, payload) => {
    if (!ws) return;

    ws.send(JSON.stringify({
      type,
      user_id: userId,
      payload,
      duration: 20
    }));
  };
  // const handleUnitAction = (unitId, type) => {

  //   // const now = Date.now() / 1000;
  
  //   // const last = unitCooldowns[unitId] || 0;
  
  //   // if (now - last < 10) {
  //   //   alert("Unit is on cooldown");
  //   //   return;
  //   // }
  
  //   setSelectedUnit(unitId);
  
  //   setSelectedAction(type);
  //   // after sendAction(...)
  //   setUnitLastActionTick(prev => ({
  //     ...prev,
  //   [selectedUnit]: gameState.tick
  //     }));
  // };
  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
  
    const rect = canvas.getBoundingClientRect();
  
    // IMPORTANT: convert screen → canvas space ONLY
    const x = (e.clientX - rect.left);
    const y = (e.clientY - rect.top);
  
    // reverse transform correctly
    const worldX = (x - offset.x) / scale;
    const worldY = (y - offset.y) / scale;
  
    const [q, r] = pixelToHex(worldX, worldY);
  
    setHoverHex({ q, r });
  
    console.log("hover:", q, r);
  
    if (!dragging) return;
  
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
  
    setOffset(o => ({ x: o.x + dx, y: o.y + dy }));
    lastMouse.current = { x: e.clientX, y: e.clientY };
  };
  const handleMouseLeave = () => {
    setHoverHex(null);
  };
  const handleUnitAction = (unitId, type) => {
    setSelectedUnit(unitId);
    setSelectedAction(type);
  
    // setUnitLastActionTick(prev => ({
    //   ...prev,
    //   [unitId]: gameState.tick
    // }));
  }; 
  /* =========================
     CLICK ON HEX (CORE)
  ========================= */
  const handleClick = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();

    const x = (e.clientX - rect.left - offset.x) / scale;
    const y = (e.clientY - rect.top - offset.y) / scale;

    const [q, r] = pixelToHex(x, y);
// detect if clicking a unit
const clickedUnit = gameState?.units?.find(u =>
  u.q === q &&
  u.r === r &&
  u.owner_id === userId
);
const getSelectedUnitData = () => {
  return gameState?.units?.find(u => u.id === selectedUnit);
};
if (clickedUnit) {
  setSelectedUnit(clickedUnit.id);
  console.log("Selected unit:", clickedUnit.id);
  return; // stop here, don't send action yet
}
    if (!selectedAction) return;

    if (selectedAction === "create_unit") {
      const unitData = getSelectedUnitData();
      sendAction("create_unit", {
        unit_id: selectedUnit,
        user_unit_id: unitData.user_unit_id,
        q,
        r
      });
    
      // setUnitCooldowns(prev => ({
      //   ...prev,
      //   [selectedUnit]: Date.now() / 1000
      // }));
    
      setSelectedAction(null);
    }

    if (selectedAction === "build") {
      const unitData = getSelectedUnitData();
      sendAction("build", {
        unit_id: selectedUnit,
        user_unit_id: unitData.user_unit_id,
        building_type: "house",
        q,
        r
      });
    
      setUnitCooldowns(prev => ({
        ...prev,
        [selectedUnit]: Date.now() / 1000
      }));
    
      setSelectedAction(null);
    }

    if (selectedAction === "move") {
      sendAction("move", {
        unit_id: selectedUnit,
        to: [q, r]
      });
    
      setUnitCooldowns(prev => ({
        ...prev,
        [selectedUnit]: Date.now() / 1000
      }));
    
      setSelectedAction(null);
    }
  };
  
  /* =========================
     MAP CONTROLS
  ========================= */
  const handleWheel = (e) => {
    e.preventDefault();
    const zoom = e.deltaY < 0 ? 1.1 : 0.9;
    setScale(s => Math.max(0.2, Math.min(s * zoom, 5)));
  };

  const handleMouseDown = (e) => {
    setDragging(true);
    lastMouse.current = { x: e.clientX, y: e.clientY };
  };

  // const handleMouseMove = (e) => {
  //   if (!dragging) return;

  //   const dx = e.clientX - lastMouse.current.x;
  //   const dy = e.clientY - lastMouse.current.y;

  //   setOffset(o => ({ x: o.x + dx, y: o.y + dy }));
  //   lastMouse.current = { x: e.clientX, y: e.clientY };
  // };
  const getTileInfo = (q, r) => {
    if (!gameState) return { units: [], buildings: [] };
  
    const units = gameState.units?.filter(u => u.q === q && u.r === r) || [];
    const buildings = gameState.buildings?.filter(b => b.q === q && b.r === r) || [];
  
    return { units, buildings };
  };
  /* =========================
     RENDER
  ========================= */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
  
    const handler = (e) => {
      e.preventDefault();
  
      const zoom = e.deltaY < 0 ? 1.1 : 0.9;
      setScale(s => Math.max(0.2, Math.min(s * zoom, 5)));
    };
  
    canvas.addEventListener("wheel", handler, { passive: false });
  
    return () => {
      canvas.removeEventListener("wheel", handler);
    };
  }, [scale]);
  useEffect(() => {
    if (!gameState) return;
  
    if (gameState.is_over) {
      setGameEnded(true);
    }
  }, [gameState]);
  useEffect(() => {
    const data = tab === "editor" ? gridData : gameState;
    if (!data) return;

    const ctx = canvasRef.current.getContext("2d");

    ctx.clearRect(0, 0, 900, 650);

    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);

    /* HEXES */
    data.grid?.forEach(h => {
      const { x, y } = hexToPixel(h.q, h.r);
      drawHex(ctx, x, y, COLORS[h.type] || "#999");
    });

    /* UNITS */
    data.units?.forEach(u => {
      const { x, y } = hexToPixel(u.q, u.r);
      drawDot(ctx, x, y, COLORS.unit);
    });

    /* BUILDINGS */
    data.buildings?.forEach(b => {
      const { x, y } = hexToPixel(b.q, b.r);
      drawDot(ctx, x, y, COLORS.building);
    });

    ctx.restore();
  }, [gridData, gameState, scale, offset, tab]);

  /* =========================
     UI
  ========================= */
  return (
    <div>
{!userId && (
  <div>
    <h3>Login</h3>

    <input
      placeholder="email"
      value={email}
      onChange={e => setEmail(e.target.value)}
    />

    <input
      placeholder="password"
      type="password"
      value={password}
      onChange={e => setPassword(e.target.value)}
    />

    <button onClick={login}>Login</button>
  </div>
)}
{userData && (
  <div style={{ marginBottom: 20 }}>

    <h3>User Data</h3>

    <div>
      <strong>Currencies:</strong>
      {userData?.currencies?.map(c => (
  <div key={c.name}>
    {c.name}: {c.balance}
  </div>
))}
    </div>

    <div>
      <strong>Units:</strong>
      {userData?.units?.map(u => (
  <div key={u.id}>
    {u.name} (lvl {u.level})
  </div>
  
))}
    </div>
    <div style={{ marginTop: 10 }}>
  <h3>Select Units for Game</h3>

  {userData?.units?.map(u => (
    <div key={u.id}>
      <input
        type="checkbox"
        checked={selectedUnits.includes(u.id)}
        onChange={(e) => {
          if (e.target.checked) {
            setSelectedUnits(prev => [...prev, u.id]);
          } else {
            setSelectedUnits(prev => prev.filter(id => id !== u.id));
          }
        }}
      />
      {u.name} (lvl {u.level})
    </div>
  ))}
</div>
    <div>
      <strong>Items:</strong>
      {userData?.items?.map(i => (
  <div key={i.name}>
    {i.name} x{i.qty}
  </div>
))}
    </div>

  </div>
)}
      {/* TABS */}
      <div>
        <button onClick={() => setTab("editor")}>Map Editor</button>
        <button onClick={() => setTab("game")}>Game</button>
      </div>

      {/* =====================
          MAP EDITOR
      ===================== */}
      {tab === "editor" && (
        <div>

          <h3>Map Editor</h3>

          <input value={minWidth} onChange={e => setMinWidth(+e.target.value)} placeholder="width" />
          <input value={minHeight} onChange={e => setMinHeight(+e.target.value)} placeholder="height" />
          <input value={hexCount} onChange={e => setHexCount(+e.target.value)} placeholder="hexes" />

          <button onClick={generateBoard}>Generate</button>

          <canvas
            ref={canvasRef}
            width={900}
            height={650}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={() => setDragging(false)}
            onClick={handleClick}
            style={{ border: "1px solid black" }}
          />

        </div>
      )}

      {/* =====================
          GAME
      ===================== */}
      {tab === "game" && (
        <div>

          <h3>Multiplayer Game</h3>

          {gameEnded && (
  <div>
    <h2>
      {gameState?.winner === userId ? "🏆 You Win!" : "💀 You Lose"}
    </h2>

    <button onClick={startNewGame}>
      Start New Game
    </button>
  </div>
)}
{!gameId && !gameEnded && (
  <button onClick={startNewGame}>
    Start Game
  </button>
)}
          {gameId && !gameEnded && (
            <>
              <p>Game: {gameId}</p>

              <div>
                <button onClick={() => setSelectedAction("create_unit")}>Create Unit</button>
                <button onClick={() => setSelectedAction("build")}>Build</button>
                <button onClick={() => setSelectedAction("move")}>Move</button>
                <button onClick={() => {
  setSelectedAction(null);
  setSelectedUnit(null);
}}>
  Cancel
</button>
              </div>
              <div style={{ display: "flex", gap: 20, marginBottom: 10 }}>
              {gameState?.units
  ?.filter(u => u.owner_id === userId && u.is_commander)
  .map(unit => {

    // const lastAction = unitCooldowns[unit.id] || 0;
    // const now = Date.now() / 1000;

    // // const canAct = (now - lastAction) >= 10;
    // const cooldown = unit.cooldown ; // fallback just in case
    // const canAct = (now - lastAction) >= cooldown;
    // const timeLeft = Math.max(0, cooldown - (now - lastAction));
    const currentTick = gameState?.tick || 0;

    const lastTick = unit.last_action_tick || 0;
    
    const cooldownTicks = (unit.cooldown || 10) * 20;
    
    const ticksPassed = currentTick - lastTick;
    
    const canAct = ticksPassed >= cooldownTicks;
    
    const ticksRemaining = Math.max(0, cooldownTicks - ticksPassed);
    const timeLeft = ticksRemaining / 20;
    return (
      <div key={unit.id} style={{
        border: "1px solid black",
        padding: 10,
        opacity: canAct ? 1 : 0.5
      }}>
  {!canAct && (
    <div style={{ fontSize: 12 }}>
      ⏳ {timeLeft.toFixed(1)}s
    </div>
  )}
        <div>Unit {unit.id.slice(0, 4)}</div>

        <button disabled={!canAct} onClick={() => handleUnitAction(unit.id, "create_unit")}>
          Create
        </button>

        <button disabled={!canAct} onClick={() => handleUnitAction(unit.id, "build")}>
          Build
        </button>

        <button disabled={!canAct} onClick={() => handleUnitAction(unit.id, "move")}>
          Move
        </button>

      </div>
    );
})}
{gameState?.is_over && (
  <div style={{
    position: "absolute",
    top: 20,
    left: 20,
    background: "white",
    padding: 10,
    border: "2px solid black"
  }}>
    {gameState.winner === userId ? "🏆 You Win!" : "💀 You Lose"}
  </div>
)}
</div>

              <canvas
                ref={canvasRef}
                width={900}
                height={650}
                onWheel={(e) => {
                  e.preventDefault();
                  handleWheel(e);
                }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                // onMouseLeave={handleMouseLeave}
                onMouseUp={() => setDragging(false)}
                onClick={handleClick}
                style={{
                  border: "1px solid black",
                  cursor: "crosshair"
                }}
                
              />
            </>
          )}
{hoverHex && gameState && (
  <div style={{
    position: "absolute",
    bottom: 20,
    right: 20,
    background: "white",
    border: "1px solid black",
    padding: 10,
    zIndex: 1000
  }}>
    {(() => {
      const { units, buildings } = getTileInfo(hoverHex.q, hoverHex.r);

      return (
        <>
          <div><b>Tile:</b> {hoverHex.q}, {hoverHex.r}</div>

          <div>
            <b>Units:</b>
            {units.length === 0
              ? " none"
              : units.map(u => (
                  <div key={u.id}>
                    {u.id.slice(0, 4)} HP: {u.hp}
                  </div>
                ))
            }
          </div>

          <div>
            <b>Buildings:</b>
            {buildings.length === 0
              ? " none"
              : buildings.map(b => (
                  <div key={b.id}>
                    {b.type} HP: {b.hp}
                  </div>
                ))
            }
          </div>
        </>
      );
    })()}
  </div>
)}
        </div>
        
      )}

    </div>
  );
}