/* eslint-disable no-unused-vars */
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTools, FaGamepad, FaTrophy } from 'react-icons/fa';
import FruitBasketGame from './FruitBasketGame';

const HIGH_SCORE_KEY = 'haswin_fruit_basket_highscore';

const MaintenanceGameOverlay = ({ isOpen }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [savedBest, setSavedBest] = useState(() => {
    try {
      const val = localStorage.getItem(HIGH_SCORE_KEY);
      return val ? parseInt(val, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const handleOpenNotice = () => {
    try {
      const val = localStorage.getItem(HIGH_SCORE_KEY);
      if (val) setSavedBest(parseInt(val, 10) || 0);
    } catch {
      // Ignore storage errors
    }
    setIsPlaying(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[3px]"
        >
          {isPlaying ? (
            <FruitBasketGame onBackToNotice={handleOpenNotice} />
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 16 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              className="relative mx-4 w-full max-w-lg rounded-3xl bg-gray-950/90 border border-cyan-500/40 p-6 sm:p-8 shadow-[0_0_65px_rgba(6,182,212,0.28)] text-center overflow-hidden"
            >
              {/* Subtle glowing top accent */}
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-32 bg-cyan-500/20 blur-3xl pointer-events-none" />

              {/* Status Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-400/35 text-amber-300 text-xs font-semibold tracking-wide uppercase mb-5">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                <FaTools className="text-amber-400" />
                Site Under Maintenance
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 leading-tight">
                We&apos;ll Be Right Back!
              </h2>

              <p className="text-gray-300 text-sm sm:text-base leading-relaxed mb-6">
                This portfolio is currently under maintenance while we roll out fresh updates.{' '}
                <span className="text-cyan-300 font-medium">
                  In the meantime, you can play this game!
                </span>
              </p>

              {/* Fruit Basket Game Card */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 sm:p-5 mb-6 text-left">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">🧺</span>
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-white leading-tight">
                        Fruit Basket Catcher
                      </h3>
                      <p className="text-xs text-gray-400">
                        Catch falling fruits &amp; power-ups over the site!
                      </p>
                    </div>
                  </div>
                  {savedBest > 0 && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-mono font-bold">
                      <FaTrophy className="text-[11px]" /> {savedBest}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-gray-300">
                  <div className="flex items-center gap-2 bg-black/30 rounded-xl px-2.5 py-2 border border-white/5">
                    <span className="text-base">🍍</span>
                    <span><strong className="text-amber-300">Pineapple:</strong> 2x Frenzy</span>
                  </div>
                  <div className="flex items-center gap-2 bg-black/30 rounded-xl px-2.5 py-2 border border-white/5">
                    <span className="text-base">🫐</span>
                    <span><strong className="text-sky-300">Frost Berry:</strong> Slow-Mo</span>
                  </div>
                  <div className="flex items-center gap-2 bg-black/30 rounded-xl px-2.5 py-2 border border-white/5">
                    <span className="text-base">🥝</span>
                    <span><strong className="text-emerald-300">Kiwi:</strong> Fruit Magnet</span>
                  </div>
                  <div className="flex items-center gap-2 bg-black/30 rounded-xl px-2.5 py-2 border border-white/5">
                    <span className="text-base">🍒 / 💣</span>
                    <span><strong className="text-rose-300">+Life</strong> / Avoid Bomb</span>
                  </div>
                </div>
              </div>

              {/* Play CTA */}
              <motion.button
                onClick={() => setIsPlaying(true)}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-white font-bold text-base shadow-[0_0_25px_rgba(6,182,212,0.45)] transition-all flex items-center justify-center gap-2.5"
              >
                <FaGamepad className="text-xl" />
                Play Fruit Basket Game
              </motion.button>

              <p className="mt-3 text-[11px] text-gray-500">
                Use mouse, touch drag, or ← → arrow keys to move the basket
              </p>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MaintenanceGameOverlay;
