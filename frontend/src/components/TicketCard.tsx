import { useState } from 'react'
import { useDemo } from '../api/queries'
import type { Reservation } from '../api/types'
import { ticketLine } from '../lib/ticket'
import { ChevronIcon } from './icons'
import { TicketDialog } from './TicketDialog'

/** 내 티켓. 왼쪽이 뜯는 번호표이고, 누르면 QR이 있는 티켓이 가운데에 뜬다. */
export function TicketCard({ ticket }: { ticket: Reservation }) {
  const { data: demo } = useDemo()
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="ticket flex w-full items-center rounded-2xl bg-accent py-4 text-left text-white transition-colors hover:bg-accent-deep"
      >
        <span className="w-25 shrink-0 text-center">
          <span className="block text-xs text-white/85">예약번호</span>
          <span className="block text-3xl leading-tight font-bold">{ticket.number}번</span>
        </span>
        <span className="min-w-0 flex-1 border-l-2 border-dashed border-white/40 pl-5">
          <span className="block truncate text-lg font-bold">{ticket.shop.name}</span>
          <span className="block text-[0.9375rem] text-white/85">{demo && ticketLine(ticket, demo.now)}</span>
        </span>
        <ChevronIcon className="mr-3 size-5 shrink-0" />
      </button>
      {isOpen && <TicketDialog ticket={ticket} onClose={() => setIsOpen(false)} />}
    </>
  )
}
