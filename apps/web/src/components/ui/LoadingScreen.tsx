'use client'

import { motion } from 'framer-motion'
import { useFestive } from '@/lib/festive'
import { Snowflake } from '@/components/festive/FestiveArt'

export default function LoadingScreen() {
  const festive = useFestive()
  return (
    <div className="min-h-screen bg-valor-dark flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        {festive ? (
          <motion.div
            className="text-sky-200"
            style={{ filter: 'drop-shadow(0 0 10px rgba(147,197,253,0.6))' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
          >
            <Snowflake size={64} />
          </motion.div>
        ) : (
          <motion.div
            className="w-16 h-16 rounded-full border-4 border-valor-border border-t-valor-gold"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
        )}
        <motion.p
          className="text-valor-gold font-display text-sm tracking-widest uppercase"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          Loading Valor
        </motion.p>
      </div>
    </div>
  )
}
