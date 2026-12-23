import { describe, expect, it } from 'vitest'
import { placeStanding, spotBeside } from '../../src/core/friends/visit'

const screen = { x: 0, y: 0, width: 1920, height: 1040 }
const second = { x: 1920, y: 200, width: 1280, height: 680 }
const visitor = { size: 96, width: 220, height: 160 }
const duck = { x: 800, y: 944, width: 96, height: 96 }

describe('a visiting duck', () => {
  it('stands right beside yours, feet level', () => {
    expect(spotBeside(duck, screen, visitor)).toEqual({ x: 944, y: 1040 })
  })

  it('stands on the left when the screen ends', () => {
    expect(spotBeside({ ...duck, x: 1800 }, screen, visitor)).toEqual({ x: 1752, y: 1040 })
  })

  it('gets a window around the spot', () => {
    expect(placeStanding({ x: 500, y: 700 }, [screen], visitor)).toEqual({
      bounds: { x: 390, y: 540, width: 220, height: 160 },
      shift: 0,
      spot: { x: 500, y: 700 },
    })
  })

  it('reaches the very edge of a screen while its texts stay on it', () => {
    const left = placeStanding({ x: -50, y: 700 }, [screen], visitor)
    expect(left.spot.x).toBe(48)
    expect(left.bounds.x).toBe(0)
    expect(left.shift).toBe(-62)
    const right = placeStanding({ x: 5000, y: 700 }, [screen], visitor)
    expect(right.spot.x).toBe(1872)
    expect(right.bounds.x).toBe(1700)
    expect(right.shift).toBe(62)
  })

  it('never leaves the top or the bottom', () => {
    expect(placeStanding({ x: 500, y: 0 }, [screen], visitor).bounds.y).toBe(0)
    expect(placeStanding({ x: 500, y: 9000 }, [screen], visitor).spot.y).toBe(1040)
  })

  it('stays on the screen it was put on', () => {
    const place = placeStanding({ x: 2500, y: 880 }, [screen, second], visitor)
    expect(place.spot).toEqual({ x: 2500, y: 880 })
  })

  it('comes back when its screen is unplugged', () => {
    expect(placeStanding({ x: 2500, y: 880 }, [screen], visitor).spot).toEqual({ x: 1872, y: 880 })
  })
})
