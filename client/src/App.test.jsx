import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import App from './App.jsx'

afterEach(() => cleanup())

describe('Sakura Food storefront', () => {
  it('renders the premium Japanese food homepage', () => {
    render(<MemoryRouter><App /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: /Discover the.*Taste of Japan/i })).toBeInTheDocument()
    expect(screen.getByText(/Taste the Authentic Flavours/i)).toBeInTheDocument()
  })

  it('renders the complete initial menu categories', () => {
    render(<MemoryRouter initialEntries={['/menu']}><App /></MemoryRouter>)
    expect(screen.getAllByText(/Sushi|Ramen|Bento|Tempura|Udon|Japanese Desserts|Matcha Drinks/i).length).toBeGreaterThan(3)
  })
})
