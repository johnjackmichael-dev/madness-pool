// All site styles. Imported by App.jsx.
export const css = `

@import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
:root{
  --navy:#0f1b2d;--navy2:#162238;--navy3:#1c2d47;--navyL:#243a5e;
  --bg:#fff;--bg2:#f8fafc;--bg3:#f1f5f9;--bg4:#e2e8f0;
  --bdr:#e2e8f0;--bdr2:#cbd5e1;
  --g:#16a34a;--g2:#22c55e;--gg:rgba(22,163,74,0.08);--gg2:rgba(22,163,74,0.15);
  --red:#dc2626;--rg:rgba(220,38,38,0.06);--ylw:#ca8a04;--yg:rgba(202,138,4,0.08);
  --blu:#2563eb;--blg:rgba(37,99,235,0.06);
  --t1:#0f172a;--t2:#334155;--t3:#64748b;--t4:#94a3b8;--t5:#cbd5e1;
  --fd:'Archivo',sans-serif;--fm:'JetBrains Mono',monospace;
}
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
body,#root{background:var(--bg2);color:var(--t1);font-family:var(--fd);min-height:100vh;-webkit-font-smoothing:antialiased}
::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:var(--bdr2);border-radius:3px}

.shell{min-height:100vh;display:flex;flex-direction:column}
.main{max-width:820px;margin:0 auto;padding:20px 16px 48px;width:100%;flex:1}

/* Toast */
.toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:var(--navy);color:#fff;padding:10px 24px;border-radius:8px;font-size:13px;font-weight:600;z-index:200;animation:toastIn .3s ease;box-shadow:0 8px 24px rgba(0,0,0,.2)}
@keyframes toastIn{from{opacity:0;transform:translateX(-50%) translateY(12px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}

/* Header */
.hdr{background:var(--navy);padding:14px 20px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100}
.brand{font-weight:900;font-size:18px;letter-spacing:1.5px;text-transform:uppercase;color:#fff}
.brand em{font-style:normal;color:var(--g2)}
.brand small{display:block;font-weight:500;font-size:9px;letter-spacing:2px;color:rgba(255,255,255,0.4);text-transform:uppercase;margin-top:1px}
.hdr-r{display:flex;align-items:center;gap:10px}
.hdr-u{font-family:var(--fm);font-size:10px;color:rgba(255,255,255,0.5);max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.btn-out{background:none;border:1px solid rgba(255,255,255,0.15);color:rgba(255,255,255,0.4);padding:4px 10px;border-radius:3px;cursor:pointer;font-size:9px;font-family:var(--fm);letter-spacing:1.5px;text-transform:uppercase;transition:all .2s}
.btn-out:hover{border-color:var(--red);color:#fff}

/* Countdown */
.cd-bar{background:#f1f5f9;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:50px;z-index:99;border-bottom:1px solid var(--bdr)}
.cd-left{display:flex;flex-direction:column;gap:2px;width:100%}
.cd-round{font-weight:800;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:var(--navy)}
.cd-lock-time{font-family:var(--fm);font-size:10px;color:var(--t3);letter-spacing:1px;font-weight:700;text-transform:uppercase}

/* Status pills in countdown bar */
.cd-status-pill{font-family:var(--fm);font-size:9px;font-weight:700;padding:3px 10px;border-radius:4px;letter-spacing:1px}
.cd-pill-done{background:rgba(34,197,94,0.15);color:#16a34a;border:1px solid rgba(34,197,94,0.3)}
.cd-pill-notdone{background:rgba(239,68,68,0.15);color:#dc2626;border:1px solid rgba(239,68,68,0.3)}
.cd-pill-wait{background:rgba(0,0,0,0.05);color:var(--t4);border:1px solid var(--bdr)}
.cd-done-bar{border-left:4px solid #16a34a}
.cd-notdone-bar{border-left:4px solid #dc2626}

/* Nav */
.nav{background:var(--bg);border-bottom:1px solid var(--bdr);display:flex;padding:0 16px;overflow-x:auto;-webkit-overflow-scrolling:touch}
.nav::-webkit-scrollbar{height:0}
.nt{padding:12px 16px;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:var(--t4);background:none;border:none;cursor:pointer;border-bottom:2px solid transparent;transition:all .2s;white-space:nowrap}
.nt:hover{color:var(--t2)}
.nt.on{color:var(--navy);border-bottom-color:var(--navy)}

/* Cards */
.crd{background:var(--bg);border:1px solid var(--bdr);border-radius:10px;padding:22px;margin-bottom:14px;box-shadow:0 1px 3px rgba(0,0,0,0.04)}
.crd-t{font-size:13px;font-weight:800;letter-spacing:2.5px;text-transform:uppercase;color:var(--t3);margin-bottom:16px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bdg{font-family:var(--fm);font-size:9px;font-weight:600;padding:3px 8px;border-radius:3px;letter-spacing:.5px}
.bdg-g{background:var(--gg);color:var(--g)}.bdg-r{background:var(--rg);color:var(--red)}.bdg-y{background:var(--yg);color:var(--ylw)}.bdg-b{background:var(--blg);color:var(--blu)}.bdg-navy{background:rgba(15,27,45,0.06);color:var(--navy)}

/* Buttons */
.btn{font-weight:700;font-size:12px;letter-spacing:2px;text-transform:uppercase;padding:10px 24px;border-radius:6px;cursor:pointer;border:none;transition:all .2s;font-family:var(--fd)}
.btn-navy{background:var(--navy);color:#fff}.btn-navy:hover{background:var(--navy2)}
.btn-g{background:var(--g);color:#fff}.btn-g:hover{background:var(--g2)}
.btn-g:disabled,.btn-navy:disabled{opacity:.3;cursor:not-allowed}
.btn-gh{background:transparent;border:1px solid var(--bdr);color:var(--t3)}.btn-gh:hover{border-color:var(--navy);color:var(--navy)}
.btn-d{background:var(--rg);color:var(--red);border:1px solid rgba(220,38,38,.12)}.btn-d:hover{background:rgba(220,38,38,.1)}
.btn-sm{padding:6px 14px;font-size:10px}

/* Inputs */
.inp{background:var(--bg);border:1px solid var(--bdr);color:var(--t1);padding:12px 14px;border-radius:6px;font-family:var(--fd);font-size:14px;width:100%;transition:all .2s}
.inp:focus{outline:none;border-color:var(--navy);box-shadow:0 0 0 3px rgba(15,27,45,0.06)}
.inp::placeholder{color:var(--t5)}
select.inp{cursor:pointer;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath fill='%2394a3b8' d='M5 6L0 0h10z'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center}
.fld{margin-bottom:14px}.lbl{font-family:var(--fm);font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:1.5px;color:var(--t4);margin-bottom:5px;display:block}

/* Login */
.lw{display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;background:var(--navy)}
.lc{background:var(--bg);border-radius:12px;padding:44px 36px;width:100%;max-width:440px;box-shadow:0 24px 64px rgba(0,0,0,.3)}
.lb{font-size:34px;font-weight:900;text-align:center;letter-spacing:2px;text-transform:uppercase;color:var(--navy);margin-bottom:4px}
.lb em{font-style:normal;color:var(--g)}
.ls{text-align:center;font-family:var(--fm);font-size:10px;color:var(--t4);letter-spacing:1.5px;margin-bottom:6px}
.ldiv{width:32px;height:3px;background:var(--navy);margin:16px auto 24px;border-radius:2px}
.lerr{background:var(--rg);color:var(--red);padding:10px 14px;border-radius:6px;font-size:12px;margin-bottom:14px;text-align:center;border:1px solid rgba(220,38,38,.1)}
.lf{text-align:center;margin-top:18px;font-size:12px;color:var(--t4)}
.lf button{background:none;border:none;color:var(--navy);cursor:pointer;font-family:var(--fd);font-size:12px;font-weight:700}
.lf button:hover{text-decoration:underline}
.ng{display:grid;grid-template-columns:1fr 1fr;gap:10px}
/* Rules on login */
.rules{margin-top:24px;padding-top:20px;border-top:1px solid var(--bdr);font-size:11px;color:var(--t3);line-height:1.7}
.rules strong{color:var(--t2);font-weight:700}
.rules-title{font-weight:800;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--navy);margin-bottom:8px}

/* Game cards */
.gm{background:var(--bg);border:1px solid var(--bdr);border-radius:10px;padding:20px;margin-bottom:12px;transition:all .2s;box-shadow:0 1px 3px rgba(0,0,0,.03)}
.gm.sel{border-color:var(--navy);box-shadow:0 0 0 2px rgba(15,27,45,.1),0 4px 12px rgba(15,27,45,.06)}
.gm.lk{opacity:.6;pointer-events:none}
.gm-mu{display:flex;align-items:center;gap:16px;margin-bottom:14px}
.gm-ts{flex:1;display:flex;flex-direction:column;gap:8px}
.gm-t{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--t1)}
.gm-t.away{color:var(--t3)}
.gm-sd{font-family:var(--fm);font-size:12px;color:var(--t4);min-width:18px;text-align:right}
.gm-home-tag{font-family:var(--fm);font-size:9px;color:var(--t5);letter-spacing:1px;margin-left:4px}
.gm-ln{text-align:right;flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.gm-sp{font-family:var(--fm);font-size:16px;color:var(--navy);font-weight:700}
.gm-ou{font-family:var(--fm);font-size:12px;color:var(--t4)}
.gm-divider{height:1px;background:var(--bdr);margin:0 0 12px 0}

/* Pick buttons */
.pk-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px}
.pk-row-label{font-family:var(--fm);font-size:9px;color:var(--t5);letter-spacing:1.5px;text-transform:uppercase;margin-bottom:4px}
.pk{padding:12px 8px;border-radius:6px;cursor:pointer;font-family:var(--fm);font-size:12px;font-weight:500;text-align:center;transition:all .15s;background:var(--bg2);border:1px solid var(--bdr);color:var(--t2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pk:hover:not(:disabled){border-color:var(--navy);color:var(--t1);background:rgba(15,27,45,.03)}
.pk.on{background:var(--navy);border-color:var(--navy);color:#fff;font-weight:700;animation:pkFlash .3s ease}
.pk:disabled{cursor:not-allowed;opacity:.35}
@keyframes pkFlash{0%{transform:scale(.97)}50%{transform:scale(1.02)}100%{transform:scale(1)}}
.pk-full{font-family:var(--fm);font-size:9px;color:var(--t4);text-align:center;padding:6px;background:var(--bg3);border-radius:4px;margin-top:4px}

/* Lock bar */
.lbar{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-radius:6px;margin-bottom:14px;background:var(--bg3);border:1px solid var(--bdr);font-size:13px}
.pc{display:flex;align-items:center;gap:8px;padding:10px 14px;border-radius:6px;margin-bottom:12px;background:var(--bg);border:1px solid var(--bdr);font-size:12px}
.pc-n{font-family:var(--fm);font-weight:800;font-size:17px}
.pc-n.ok{color:var(--g)}.pc-n.part{color:var(--ylw)}.pc-of{color:var(--t4);font-family:var(--fm);font-size:11px}

/* Submitted success banner */
.sub-banner{background:var(--g);color:#fff;border-radius:8px;padding:16px 20px;margin-bottom:14px;display:flex;align-items:center;gap:12px;animation:fu .3s ease}
.sub-banner .sb-icon{width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;font-weight:900}
.sub-banner .sb-text{font-weight:700;font-size:14px;letter-spacing:.5px}
.sub-banner .sb-sub{font-size:11px;font-weight:500;opacity:.85;margin-top:2px}
.sub-banner.is-locked{background:var(--navy)}

/* Progress bar */
.prog{height:6px;background:var(--bdr);border-radius:3px;margin-bottom:14px;overflow:hidden}
.prog-fill{height:100%;border-radius:3px;transition:width .3s ease}
.prog-fill.full{background:var(--g)}
.prog-fill.part{background:var(--ylw)}

/* Missed round warning */
.missed{background:var(--rg);border:1px solid rgba(220,38,38,.12);border-radius:6px;padding:10px 14px;margin-bottom:12px;font-size:12px;color:var(--red);font-weight:600;display:flex;align-items:center;gap:8px}
/* Not submitted warning */
.not-sub-banner{background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;padding:12px 16px;margin-bottom:14px;font-size:12px;color:#92400e;font-weight:600;line-height:1.5}

/* Standings */
.lr{display:grid;grid-template-columns:30px 1fr 48px 64px;align-items:center;padding:11px 12px;gap:6px;border-bottom:1px solid var(--bdr)}
.lh-cell{font-family:var(--fm);font-size:9px;color:var(--t4);letter-spacing:1.5px;font-weight:700;text-transform:uppercase}
.lr:hover{background:var(--bg2)}
.lr.lh{font-family:var(--fm);font-size:8px;color:var(--t4);text-transform:uppercase;letter-spacing:1.5px;border-bottom:2px solid var(--bdr)}
.lr:last-child{border-bottom:none}
.lr.top1,.lr-left.top1{background:rgba(22,163,74,.04)}.lr.topL,.lr-left.topL{background:var(--rg)}
.lrk{font-size:20px;font-weight:900;color:var(--t5);text-align:center}
.lrk.p1{color:var(--g)}.lrk.pL{color:var(--red)}
.lnm{font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--t2)}
.lpt{font-family:var(--fm);font-weight:700;color:var(--navy);text-align:right;font-size:14px}
.lrc{font-family:var(--fm);font-size:10px;color:var(--t4);text-align:right}
.lst{text-align:center}
.dt{display:inline-block;width:6px;height:6px;border-radius:50%}
.dt-g{background:var(--g)}.dt-y{background:var(--ylw)}.dt-r{background:var(--red)}

/* Payout */
.pay-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media(max-width:480px){.pay-grid{grid-template-columns:1fr}}
.pay-card{padding:14px;border-radius:8px;border:1px solid var(--bdr)}
.pay-card.gold{background:linear-gradient(135deg,rgba(22,163,74,.06),rgba(22,163,74,.02));border-color:rgba(22,163,74,.2)}
.pay-card.silver{background:var(--bg2)}.pay-card.bronze{background:var(--bg2)}.pay-card.last{background:var(--rg);border-color:rgba(220,38,38,.12)}
.pay-place{font-weight:900;font-size:22px;letter-spacing:1px;color:var(--t1)}
.pay-card.gold .pay-place{color:var(--g)}.pay-card.last .pay-place{color:var(--red)}
.pay-amt{font-family:var(--fm);font-weight:700;font-size:18px;color:var(--navy)}
.pay-desc{font-size:10px;color:var(--t4);margin-top:2px}

/* Chips */
.chp{display:inline-block;padding:5px 12px;border-radius:16px;font-family:var(--fm);font-size:10px;cursor:pointer;transition:all .15s;background:var(--bg);border:1px solid var(--bdr);color:var(--t3);margin:0 4px 6px 0}
.chp:hover{border-color:var(--navy);color:var(--t1)}
.chp.on{background:var(--navy);border-color:var(--navy);color:#fff}

/* Chat */
.cw{display:flex;flex-direction:column;height:calc(100vh - 220px);max-height:600px}
.cf-feed{flex:1;overflow-y:auto;padding:12px 0;display:flex;flex-direction:column;gap:8px}
.cb{padding:10px 14px;border-radius:10px;background:var(--bg3);border:1px solid var(--bdr);max-width:80%}
.cb.me{align-self:flex-end;background:var(--navy);border-color:var(--navy);color:#fff}
.cb.me .cbu{color:var(--g2)}.cb.me .cbts{color:rgba(255,255,255,0.4)}
.cbu{font-family:var(--fm);font-size:9px;color:var(--navy);margin-bottom:3px;font-weight:600;letter-spacing:.5px}
.cbt{font-size:13px;line-height:1.45;word-break:break-word}
.cbts{font-family:var(--fm);font-size:8px;color:var(--t4);margin-top:2px}
.ci{display:flex;gap:8px;padding-top:12px;border-top:1px solid var(--bdr)}
.ci .inp{flex:1}
.char-count{font-family:var(--fm);font-size:9px;color:var(--t5);align-self:center}

/* History */
.hi{display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--bdr);font-size:12px}
.rb{font-family:var(--fm);font-size:9px;font-weight:700;padding:3px 8px;border-radius:3px;letter-spacing:.5px}
.rw{background:var(--gg);color:var(--g)}.rl{background:var(--rg);color:var(--red)}.rp{background:var(--yg);color:var(--ylw)}.rq{background:var(--blg);color:var(--blu)}

/* Commissioner */
.cf2{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:18px;background:var(--bg2);border-radius:8px;border:1px solid var(--bdr)}
.cf2 .full{grid-column:1/-1}
.gs{background:var(--bg);border:1px solid var(--bdr);color:var(--t1);padding:5px 8px;border-radius:4px;font-size:10px;font-family:var(--fm);width:100%}
.um-row{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--bdr);font-size:12px;gap:8px;flex-wrap:wrap}
.um-name{flex:1;font-weight:600;color:var(--t2);min-width:120px}
.um-info{font-family:var(--fm);color:var(--t4);font-size:10px}

.st{font-size:16px;font-weight:800;letter-spacing:3px;text-transform:uppercase;color:var(--t3);margin-bottom:20px;padding-bottom:10px;border-bottom:2px solid var(--bdr)}
.ey{text-align:center;padding:44px 20px;color:var(--t4)}.ey p{font-size:13px;line-height:1.6}

.stabs{display:flex;gap:0;margin-bottom:16px;border:1px solid var(--bdr);border-radius:6px;overflow:hidden}
.stab{flex:1;padding:8px 12px;font-size:10px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;text-align:center;cursor:pointer;background:var(--bg);color:var(--t4);border:none;transition:all .15s}
.stab:not(:last-child){border-right:1px solid var(--bdr)}
.stab.on{background:var(--navy);color:#fff}

@keyframes fu{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
.an{animation:fu .3s ease}
@keyframes gl{0%,100%{opacity:1}50%{opacity:.4}}
.ld{animation:gl 1.4s infinite}

@media(max-width:600px){
  .main{padding:14px 10px 36px}.lr{grid-template-columns:24px 1fr 38px 52px;padding:9px 6px;gap:3px}.lnm{font-size:10px}
  .hdr{padding:10px 14px}.brand{font-size:15px}.brand small{font-size:8px}.lb{font-size:26px}.lc{padding:28px 20px}
  .ng{grid-template-columns:1fr}.cf2{grid-template-columns:1fr}.gm-t{font-size:13px}
  .cd-bar{padding:8px 14px;top:44px}.cd-round{font-size:10px}
  .stabs{flex-wrap:wrap}.stab{font-size:9px;padding:6px 8px}
  .lr-left{grid-template-columns:22px 1fr 34px 50px !important}
  .lh-cell{font-size:8px !important}
  .lnm{font-size:10px;min-width:100px}
}

/* ── Bowl season additions ─────────────────────────────────────────────── */
.day-h{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:22px 0 10px;padding-bottom:8px;border-bottom:2px solid var(--navy)}
.day-h:first-of-type{margin-top:6px}
.day-t{font-weight:900;font-size:15px;letter-spacing:2px;text-transform:uppercase;color:var(--navy)}
.day-m{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.gm-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:12px;flex-wrap:wrap}
.gm-bowl{font-weight:800;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--navy)}
.gm-when{font-family:var(--fm);font-size:10px;color:var(--t4);letter-spacing:.5px}
.gm.lk{opacity:1;pointer-events:auto;background:var(--bg2)}
.gm.ex{opacity:.5}
.gm-t{text-transform:none;letter-spacing:0;font-size:17px}
.gm-nm{display:flex;align-items:baseline;gap:6px;min-width:0}
.gm-rk{font-family:var(--fm);font-size:11px;color:var(--t4);font-weight:600}
.gm-sc{margin-left:auto;font-family:var(--fm);font-weight:800;font-size:20px;color:var(--navy);padding-left:10px}
.gm-sc.dim{color:var(--t4);font-weight:600}
.gm-note{font-size:12px;color:var(--t3);line-height:1.5;margin-top:-4px;margin-bottom:10px}
.ln-tag{display:inline-block;font-family:var(--fm);font-size:9px;font-weight:700;letter-spacing:1px;padding:3px 8px;border-radius:3px;text-transform:uppercase}
.ln-final{background:var(--gg2);color:var(--g)}
.ln-float{background:var(--yg);color:var(--ylw)}
.ln-none{background:var(--bg3);color:var(--t4)}
.ln-man{background:var(--blg);color:var(--blu)}
.gm-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:8px}
.gm-res{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:6px;background:var(--bg);border:1px solid var(--bdr);font-size:13px;font-weight:600}
.gm-res.none{color:var(--red);background:var(--rg);border-color:rgba(220,38,38,.12)}
.flt{display:flex;gap:0;margin-bottom:14px;border:1px solid var(--bdr);border-radius:6px;overflow:hidden}
.flt button{flex:1;padding:9px 8px;font-size:10px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;cursor:pointer;background:var(--bg);color:var(--t4);border:none;font-family:var(--fd);transition:all .15s}
.flt button:not(:last-child){border-right:1px solid var(--bdr)}
.flt button.on{background:var(--navy);color:#fff}
.save-st{font-family:var(--fm);font-size:10px;font-weight:600;letter-spacing:1px}
.info{background:var(--blg);border:1px solid rgba(37,99,235,.15);border-radius:6px;padding:12px 14px;margin-bottom:14px;font-size:12px;color:var(--t2);line-height:1.6}
.info strong{color:var(--navy)}
.bd-row{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--bdr);font-size:12px;align-items:flex-start}
.bd-row:last-child{border-bottom:none}
.bd-lbl{flex:0 0 46%;font-weight:700;color:var(--t2);display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.bd-names{flex:1;color:var(--t3);line-height:1.5}
.bd-ct{font-family:var(--fm);font-size:10px;color:var(--t4)}
.adm{padding:16px 0;border-bottom:1px solid var(--bdr)}
.adm:last-child{border-bottom:none}
.adm-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px}
.adm-t{font-weight:800;font-size:13px}
.adm-s{font-family:var(--fm);font-size:10px;color:var(--t4);margin-bottom:10px;line-height:1.6}
.adm-g{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;margin-bottom:10px}
.adm-g .inp{padding:8px 10px;font-size:13px}
.adm-g2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}
.adm-btns{display:flex;gap:6px}
.lr.bowl{grid-template-columns:30px 1fr 48px 64px 52px}
@media(max-width:600px){
  .lr.bowl{grid-template-columns:24px 1fr 38px 52px 44px}
  .gm{padding:14px}.gm-t{font-size:15px}.gm-sc{font-size:17px}
  .adm-g{grid-template-columns:1fr 1fr}.adm-g .adm-btns{grid-column:1/-1}
  .bd-lbl{flex-basis:50%}
  .cw{height:calc(100vh - 240px)}
}

.brand{min-width:0;flex:1}.hdr-r{flex-shrink:0}
.brand small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adm-g{grid-template-columns:1fr 1fr 190px}
@media(max-width:600px){
  .hdr-u{max-width:110px}
  .adm-g{grid-template-columns:1fr 1fr}
}

/* ── Pick options with pool-share bars ─────────────────────────────────── */
.gm{padding:16px 16px 14px}
.opt{position:relative;display:flex;align-items:center;gap:10px;width:100%;min-height:50px;padding:8px 12px;margin-bottom:6px;border-radius:8px;border:1px solid var(--bdr);background:var(--bg);color:var(--t1);font-family:var(--fd);text-align:left;cursor:pointer;overflow:hidden;transition:border-color .15s,box-shadow .15s,background .15s}
.opt>*{position:relative;z-index:1}
.opt .opt-bar{position:absolute;z-index:0;left:0;top:0;bottom:0;background:rgba(var(--tc),.24);transition:width .5s ease,background .2s ease}
.opt:hover:not(:disabled){border-color:rgb(var(--tc));box-shadow:0 2px 8px rgba(var(--tc),.14)}
.opt:focus-visible{outline:2px solid var(--blu);outline-offset:2px}
.opt:disabled{cursor:default}
/* Your pick: the team's color at full strength on the border, a stronger bar, and a check mark. */
.opt.on{background:rgba(var(--tc),.07);border-color:rgb(var(--tc));box-shadow:inset 0 0 0 1px rgb(var(--tc)),0 3px 12px rgba(var(--tc),.22);animation:pkFlash .3s ease}
.opt.on .opt-bar{background:rgba(var(--tc),.42)}
.opt.on .gm-rk,.opt.on .gm-home-tag{color:var(--t2)}
/* The options you did not pick fade back so your pick stands out. */
.opt.off .opt-bar{background:rgba(var(--tc),.11)}
.opt.off{color:var(--t3)}
.opt.off img{opacity:.75}
.opt-nm{flex:1;min-width:0;display:flex;align-items:baseline;gap:6px;font-weight:700;font-size:16px}
.opt.on .opt-nm{font-weight:800}
.opt-tn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.opt-ln{font-family:var(--fm);font-weight:700;font-size:15px;text-align:right;flex-shrink:0}
.opt-sc{font-family:var(--fm);font-weight:800;font-size:18px;min-width:28px;text-align:right;flex-shrink:0}
.opt-sc.dim{font-weight:600;opacity:.6}
.opt-pct{font-family:var(--fm);font-size:11px;font-weight:700;color:var(--t2);min-width:34px;text-align:right;flex-shrink:0}
.opt.off .opt-pct{color:var(--t4);font-weight:600}
.opt-res{font-weight:900;color:var(--g);flex-shrink:0}
.opt-chk{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;background:rgb(var(--tc));color:var(--tk);font-size:12px;font-weight:900;flex-shrink:0}
.opt.tot{min-height:44px;margin-bottom:0}
.opt.tot .opt-nm{font-family:var(--fm);font-size:13px;font-weight:600}
.opt.tot .opt-bar{background:rgba(var(--tc),.09)}
.opt.tot.on .opt-bar{background:rgba(var(--tc),.2)}
.opt.tot.off .opt-bar{background:rgba(var(--tc),.05)}
.opt-2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.opt.l:not(.on){color:var(--t4)}
.gm.lk .opt:not(.on){background:var(--bg)}
.gm-foot{margin-top:10px}
.gm-tags{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.gm-ct{font-family:var(--fm);font-size:10px;color:var(--t4);letter-spacing:.5px}
.gm-res{margin-top:8px}
/* ── Payments ──────────────────────────────────────────────────────────── */
.pay-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
.pay-stat{padding:12px 14px;border:1px solid var(--bdr);border-radius:8px;background:var(--bg2)}
.pay-stat-v{font-family:var(--fm);font-weight:700;font-size:22px;color:var(--navy)}
.pay-stat-l{font-size:10px;color:var(--t4);margin-top:2px}
.pay-row{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) 118px;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--bdr)}
.pay-row:last-child{border-bottom:none}
.pay-who{min-width:0}
.pay-who .um-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.pay-row:not(.ok) .pay-who .um-info{color:var(--red)}
.pay-row.ok .pay-who .um-info{color:var(--g)}
.pay-note{padding:8px 10px;font-size:12px}
.pay-btn{padding:8px 6px;letter-spacing:1px;white-space:nowrap}
@media(max-width:600px){
  .gm{padding:12px 12px 10px}
  .opt{gap:8px;padding:8px 10px}.opt-nm{font-size:14px}.opt-ln{font-size:13px}.opt.tot .opt-nm{font-size:12px}
  .pay-sum{gap:6px}.pay-stat{padding:10px}.pay-stat-v{font-size:18px}
  .pay-row{grid-template-columns:minmax(0,1fr) 108px}.pay-note{grid-column:1/-1;grid-row:2}
}

/* ── Countdown bar, board grid, standings (bowl season) ────────────────── */
.cd-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cd-tm{color:var(--navy);font-weight:700;font-size:12px;letter-spacing:.5px}
.cd-when{color:var(--t3);font-family:var(--fm);font-size:10px}
.cd-cd{font-family:var(--fm);font-size:11px;font-weight:700}
.gm-cd{font-family:var(--fm);font-size:10px;font-weight:700}
.grid-note{font-family:var(--fm);font-size:9px;color:var(--t4);margin-bottom:10px;padding:6px 12px;background:var(--bg3);border-radius:4px;border:1px solid var(--bdr);text-align:center}
`;
