
import { useState, useEffect } from 'react'
import './App.css'

interface Size {
  name: string
  price: number
}

interface MenuItem {
  number?: string
  name: string
  description?: string
  note?: string
  price?: number
  sizes?: Size[]
  isAvailable: boolean
  isAlcoholic?: boolean
  allergens?: string[]
}

interface SavedItem {
  number?: string
  name: string
  size?: string
  price: number
  categoryKey: string
}

interface Category {
  title: string
  displayOrder: number
  isActive: boolean
  description?: string
  note?: string
  items: MenuItem[]
}

interface MenuData {
  [key: string]: Category
}

interface AllergenData {
  letters: { [key: string]: string }
  numbers: { [key: string]: string }
}

function App() {
  const [menuData, setMenuData] = useState<MenuData | null>(null)
  const [allergenData, setAllergenData] = useState<AllergenData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [savedItems, setSavedItems] = useState<SavedItem[]>([])
  const [showSavedList, setShowSavedList] = useState(false)
  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'cards' | 'category'>('cards')
  const [currentTime, setCurrentTime] = useState(new Date())
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [globalSearchTerm, setGlobalSearchTerm] = useState('')
  const [categorySearchTerm, setCategorySearchTerm] = useState('')
  const phoneNumber = '04522 7895784'

  // Update current time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 60000) // Update every minute

    return () => clearInterval(timer)
  }, [])

  // Handle browser back/forward navigation
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const hash = window.location.hash.slice(1) // Remove # from hash

      if (hash && menuData && menuData[hash]) {
        // Navigate to category
        setSelectedCategory(hash)
        setViewMode('category')
      } else {
        // Navigate to cards view
        setSelectedCategory(null)
        setViewMode('cards')
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    }

    // Handle initial load with hash
    const initialHash = window.location.hash.slice(1)
    if (initialHash && menuData && menuData[initialHash]) {
      setSelectedCategory(initialHash)
      setViewMode('category')
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [menuData])

  // Load saved items from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('savedMenuItems')
    if (saved) {
      try {
        setSavedItems(JSON.parse(saved))
      } catch (e) {
        console.error('Error loading saved items:', e)
      }
    }
  }, [])

  // Save to localStorage whenever savedItems changes
  useEffect(() => {
    console.log('savedItems changed:', savedItems)
    localStorage.setItem('savedMenuItems', JSON.stringify(savedItems))
  }, [savedItems])

  useEffect(() => {
    fetch('/menu-data.json')
      .then(response => response.json())
      .then(data => {
        setMenuData(data.menuData)
        setAllergenData(data.allergens)
        setLoading(false)
      })
      .catch(error => {
        console.error('Fehler beim Laden der Speisekarte:', error)
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      if (!menuData) return

      const categories = Object.entries(menuData)
        .filter(([, category]) => category.isActive)
        .sort((a, b) => (a[1].displayOrder || 0) - (b[1].displayOrder || 0))

      for (const [key] of categories) {
        const element = document.getElementById(key)
        if (element) {
          const rect = element.getBoundingClientRect()
          if (rect.top >= 0 && rect.top <= window.innerHeight / 2) {
            setActiveCategory(key)

            // Scroll the active category button into view
            const navButton = document.querySelector(`.category-nav-button[data-category="${key}"]`)
            if (navButton) {
              navButton.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
                inline: 'center'
              })
            }
            break
          }
        }
      }
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [menuData])

  const formatPrice = (price: number): string => {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR'
    }).format(price)
  }

  const formatAllergens = (allergens?: string[]): JSX.Element | null => {
    if (!allergens || allergens.length === 0) return null

    // Remove duplicates while preserving order
    const uniqueAllergens = [...new Set(allergens)]

    return (
      <sup className="allergens">
        {uniqueAllergens.map((code, index) => (
          <span key={index}>
            {code}
            {index < uniqueAllergens.length - 1 ? ',' : ''}
          </span>
        ))}
      </sup>
    )
  }

  const addToSaved = (item: MenuItem, categoryKey: string, selectedSize?: Size): void => {
    const price = selectedSize ? selectedSize.price : (item.price || 0)
    const savedItem: SavedItem = {
      number: item.number,
      name: item.name,
      size: selectedSize?.name,
      price: price,
      categoryKey: categoryKey
    }
    setSavedItems(prev => {
      console.log('Adding item to saved:', savedItem)
      const newItems = [...prev, savedItem]
      console.log('New saved items:', newItems)
      return newItems
    })

    // Show toast notification
    const message = selectedSize
      ? `${item.name} (${selectedSize.name}) gemerkt!`
      : `${item.name} gemerkt!`
    setToastMessage(message)
    setShowToast(true)
    setTimeout(() => setShowToast(false), 2000)
  }

  const removeFromSaved = (index: number): void => {
    setSavedItems(prev => prev.filter((_, i) => i !== index))
  }

  const clearSavedItems = (): void => {
    setSavedItems([])
  }

  const getTotalPrice = (): number => {
    return savedItems.reduce((sum, item) => sum + item.price, 0)
  }

  const handleCall = (): void => {
    window.location.href = `tel:${phoneNumber.replace(/\s/g, '')}`
  }

  const smoothScrollTo = (targetPosition: number, duration: number = 1500): void => {
    const startPosition = window.pageYOffset
    const distance = targetPosition - startPosition
    let startTime: number | null = null

    const easeInOutCubic = (t: number): number => {
      return t < 0.5
        ? 4 * t * t * t
        : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1
    }

    const animation = (currentTime: number) => {
      if (startTime === null) startTime = currentTime
      const timeElapsed = currentTime - startTime
      const progress = Math.min(timeElapsed / duration, 1)
      const ease = easeInOutCubic(progress)

      window.scrollTo(0, startPosition + distance * ease)

      if (progress < 1) {
        requestAnimationFrame(animation)
      }
    }

    requestAnimationFrame(animation)
  }

  const scrollToCategory = (categoryKey: string): void => {
    const element = document.getElementById(categoryKey)
    if (element) {
      const yOffset = -100
      const targetPosition = element.getBoundingClientRect().top + window.pageYOffset + yOffset
      smoothScrollTo(targetPosition)
    }
  }

  const scrollToTop = (): void => {
    smoothScrollTo(0)
  }

  const scrollToSection = (sectionId: string): void => {
    const element = document.getElementById(sectionId)
    if (element) {
      const headerOffset = 80
      const targetPosition = element.getBoundingClientRect().top + window.pageYOffset - headerOffset
      smoothScrollTo(targetPosition)
    }
  }

  // Global search function - searches across all categories
  const getGlobalSearchResults = () => {
    if (!menuData || !globalSearchTerm.trim()) return []

    const results: Array<{ categoryKey: string; categoryTitle: string; item: MenuItem }> = []
    const searchLower = globalSearchTerm.toLowerCase().trim()

    Object.entries(menuData).forEach(([categoryKey, category]) => {
      category.items.forEach((item) => {
        const matchesName = item.name.toLowerCase().includes(searchLower)
        const matchesDescription = item.description?.toLowerCase().includes(searchLower)
        const matchesNumber = item.number?.includes(searchLower)

        if (matchesName || matchesDescription || matchesNumber) {
          results.push({
            categoryKey,
            categoryTitle: category.title,
            item
          })
        }
      })
    })

    return results
  }

  // Category search function - filters items within selected category
  const getFilteredCategoryItems = (items: MenuItem[]) => {
    if (!categorySearchTerm.trim()) return items

    const searchLower = categorySearchTerm.toLowerCase().trim()

    return items.filter((item) => {
      const matchesName = item.name.toLowerCase().includes(searchLower)
      const matchesDescription = item.description?.toLowerCase().includes(searchLower)
      const matchesNumber = item.number?.includes(searchLower)

      return matchesName || matchesDescription || matchesNumber
    })
  }

  const openCategory = (categoryKey: string): void => {
    setSelectedCategory(categoryKey)
    setViewMode('category')
    setCategorySearchTerm('') // Reset category search when opening
    // Update URL with category
    window.history.pushState({ category: categoryKey }, '', `#${categoryKey}`)
  }

  const closeCategory = (): void => {
    setSelectedCategory(null)
    setViewMode('cards')
    setCategorySearchTerm('') // Reset category search
    setGlobalSearchTerm('') // Reset global search
    window.scrollTo({ top: 0, behavior: 'smooth' })
    // Update URL to remove category
    window.history.pushState({ category: null }, '', '#')
  }

  const isMittagstischAvailable = (): boolean => {
    const hours = currentTime.getHours()
    const minutes = currentTime.getMinutes()
    const currentMinutes = hours * 60 + minutes
    const startTime = 11 * 60 // 11:00
    const endTime = 14 * 60 // 14:00

    return currentMinutes >= startTime && currentMinutes < endTime
  }

  const isCategoryAvailable = (categoryKey: string): boolean => {
    // Don't disable entire categories anymore - we check individual items instead
    return true
  }

  const isItemAvailable = (itemName: string): boolean => {
    // Check if item name contains "Mittagstisch"
    if (itemName.toLowerCase().includes('mittagstisch')) {
      return isMittagstischAvailable()
    }
    return true
  }

  const getCurrentTimeString = (): string => {
    const hours = currentTime.getHours().toString().padStart(2, '0')
    const minutes = currentTime.getMinutes().toString().padStart(2, '0')
    return `${hours}:${minutes}`
  }

  const getCategoryImage = (categoryKey: string): string | null => {
    const imageMap: { [key: string]: string } = {
      'angebote': '/kategoriebilder/Angebote.jpg',
      'oro': '/kategoriebilder/ORO-Klassiker.jpg',
      'pizza': '/kategoriebilder/Beliebte-Pizzen.jpg',
      'pizzabroetchen': '/kategoriebilder/PizzaBroetchen.png',
      'burger': '/kategoriebilder/Burger.jpg',
      'pasta': '/kategoriebilder/Pasta.jpg',
      'teigtaschen': '/kategoriebilder/Teigtasche.jpg',
      'gratin': '/kategoriebilder/Gratin.png',
      'sauces': '/kategoriebilder/Saucen.jpg',
      'calzone': '/kategoriebilder/Calzone.jpg',
      'snacks': '/kategoriebilder/Snacks.jpg',
      'croques': '/kategoriebilder/Croques.PNG',
      'salate': '/kategoriebilder/Salate.PNG',
      'schnitzel': '/kategoriebilder/Schnitzelgerichte.jpg',
      'gerichte-topf': '/kategoriebilder/KategorieGerichteImTopf.jpg',
      'gyros': '/kategoriebilder/GyrosVomSpieß.jpg',
      'grill': '/kategoriebilder/Grillgerichte.jpg',
      'chicken': '/kategoriebilder/ChickenWings.jpg',
      'vegetarisch': '/kategoriebilder/KategorieVegetarischeGerichte.jpg',
      'wraps': '/kategoriebilder/KategorieWrap.jpg',
      'drinks': '/kategoriebilder/Getraenke.PNG',
      'dessert': '/kategoriebilder/Nachtisch.jpg'
    }
    return imageMap[categoryKey] || null
  }

  // Scroll to category header when category view is opened
  useEffect(() => {
    if (viewMode === 'category' && selectedCategory) {
      // Small delay to ensure DOM has updated
      setTimeout(() => {
        const element = document.getElementById(selectedCategory)
        if (element) {
          const yOffset = -150 // Offset for header and back button
          const targetPosition = element.getBoundingClientRect().top + window.pageYOffset + yOffset
          smoothScrollTo(targetPosition)
        }
      }, 100)
    }
  }, [viewMode, selectedCategory])

  const getCategoryIcon = (categoryKey: string): JSX.Element => {
    const iconMap: { [key: string]: JSX.Element } = {
      'angebote': (
        <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
          <path d="M12.5 7H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>
        </svg>
      ),
      'pizza': (
        <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
        </svg>
      ),
      'pasta': (
        <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
          <path d="M8.1 13.34l2.83-2.83L3.91 3.5c-1.56 1.56-1.56 4.09 0 5.66l4.19 4.18zm6.78-1.81c1.53.71 3.68.21 5.27-1.38 1.91-1.91 2.28-4.65.81-6.12-1.46-1.46-4.2-1.1-6.12.81-1.59 1.59-2.09 3.74-1.38 5.27L3.7 19.87l1.41 1.41L12 14.41l6.88 6.88 1.41-1.41L13.41 13l1.47-1.47z"/>
        </svg>
      ),
      'salate': (
        <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8 0-1.48.41-2.86 1.12-4.06 1.19.93 2.77 1.52 4.88 1.52 1.4 0 2.64-.27 3.65-.72.35.61.55 1.31.55 2.06 0 .93-.31 1.79-.83 2.48 1.05.31 1.92.88 2.49 1.62C17.46 15.82 19 17.74 19 20c-1.66 0-3.26-.74-4.33-2H12c-4.41 0-8-3.59-8-8 0-1.48.41-2.86 1.12-4.06z"/>
        </svg>
      ),
      'schnitzel': (
        <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
          <path d="M12 2l-5.5 9h11L12 2zm0 3.84L13.93 9h-3.87L12 5.84zM17.5 13c-1.93 0-3.5 1.57-3.5 3.5s1.57 3.5 3.5 3.5 3.5-1.57 3.5-3.5-1.57-3.5-3.5-3.5zm-11 0C4.57 13 3 14.57 3 16.5S4.57 20 6.5 20 10 18.43 10 16.5 8.43 13 6.5 13zm11 1.5c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm-11 0c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2z"/>
        </svg>
      ),
      'getraenke': (
        <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
          <path d="M3 2l2.01 18.23C5.13 21.23 5.97 22 7 22h10c1.03 0 1.87-.77 1.99-1.77L21 2H3zm9 17c-1.66 0-3-1.34-3-3 0-2 3-5.4 3-5.4s3 3.4 3 5.4c0 1.66-1.34 3-3 3zm6.33-11H5.67l-.44-4h13.53l-.43 4z"/>
        </svg>
      ),
      'desserts': (
        <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
        </svg>
      ),
      'beilagen': (
        <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
          <path d="M18 2c0 .55-.45 1-1 1h-2.5c-.55 0-1-.45-1-1h-3c0 .55-.45 1-1 1H7c-.55 0-1-.45-1-1H2v20h20V2h-4zm2 18H4V4h2v2h12V4h2v16z"/>
        </svg>
      )
    }

    // Default icon if category not found
    return iconMap[categoryKey] || (
      <svg viewBox="0 0 24 24" fill="currentColor" className="category-icon">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
      </svg>
    )
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Speisekarte wird geladen...</p>
      </div>
    )
  }

  const sortedCategories = menuData
    ? Object.entries(menuData)
        .filter(([, category]) => category.isActive)
        .sort((a, b) => (a[1].displayOrder || 0) - (b[1].displayOrder || 0))
    : []

  return (
    <div className="app">
      {/* Header Navigation */}
      <header className="header-nav">
        <div className="header-content">
          {/* Logo - Left */}
          <div className="header-logo">
            <img src="/oro-logo.png" alt="ORO Pizza" className="header-logo-img" />
          </div>

          {/* Mobile Actions - Right */}
          <div className="mobile-actions">
            <button className="mobile-action-btn" onClick={handleCall}>
              <div className="mobile-action-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                </svg>
              </div>
              <span className="mobile-action-label">Anrufen</span>
            </button>
            <button className="mobile-action-btn" onClick={() => setShowSavedList(true)}>
              <div className="mobile-action-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/>
                </svg>
                <span className="mobile-action-badge">{savedItems.length}</span>
              </div>
              <span className="mobile-action-label">Merkzettel</span>
            </button>
            {/* Mobile Menu Button */}
            <button
              className="mobile-menu-button"
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              aria-label="Menü öffnen"
            >
              <div className="mobile-action-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12h18M3 6h18M3 18h18"/>
                </svg>
              </div>
              <span className="mobile-action-label">Menü</span>
            </button>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="header-links">
            <button className="header-link" onClick={() => scrollToSection('allergen-info')}>
              Allergene
            </button>
            <button className="header-link" onClick={() => scrollToSection('delivery-info')}>
              Liefergebiete
            </button>
            <button className="header-link" onClick={() => scrollToSection('pickup-bonus')}>
              Selbstabholer-Bonus
            </button>
            <button className="header-link" onClick={() => scrollToSection('contact')}>
              Kontakt & Öffnungszeiten
            </button>
          </nav>
        </div>

        {/* Mobile Menu Overlay */}
        {showMobileMenu && (
          <>
            <div className="mobile-menu-overlay" onClick={() => setShowMobileMenu(false)} />
            <nav className="mobile-menu">
              {/* Close Button */}
              <div className="mobile-menu-header">
                <h3 className="mobile-menu-title">Menü</h3>
                <button
                  className="mobile-menu-close"
                  onClick={() => setShowMobileMenu(false)}
                  aria-label="Menü schließen"
                >
                  ✕
                </button>
              </div>

              <div className="mobile-menu-links">
                <button
                  className="mobile-menu-link"
                  onClick={() => {
                    scrollToSection('allergen-info')
                    setShowMobileMenu(false)
                  }}
                >
                  Allergene
                </button>
                <button
                  className="mobile-menu-link"
                  onClick={() => {
                    scrollToSection('delivery-info')
                    setShowMobileMenu(false)
                  }}
                >
                  Liefergebiete
                </button>
                <button
                  className="mobile-menu-link"
                  onClick={() => {
                    scrollToSection('pickup-bonus')
                    setShowMobileMenu(false)
                  }}
                >
                  Selbstabholer-Bonus
                </button>
                <button
                  className="mobile-menu-link"
                  onClick={() => {
                    scrollToSection('contact')
                    setShowMobileMenu(false)
                  }}
                >
                  Kontakt & Öffnungszeiten
                </button>
              </div>
            </nav>
          </>
        )}
      </header>

      {/* Fixed Call Button */}
      <button className="call-button" onClick={handleCall} aria-label="Jetzt anrufen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
        </svg>
      </button>

      {/* Scroll to Top Button */}
      <button className="scroll-top-button" onClick={scrollToTop} aria-label="Nach oben scrollen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 15l-6-6-6 6"/>
        </svg>
      </button>

      {/* Hero Section */}
      <header className="hero">
        <div className="hero-content">
          <div className="logo-container">
            <img src="/oro-logo.png" alt="ORO Pizza Logo" className="hero-logo" />
          </div>
          <p className="tagline">Authentische italienische Pizza</p>
          <div className="call-to-action">
            <button className="cta-button" onClick={handleCall}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
              {phoneNumber}
            </button>
            <p className="order-hint">Telefonisch bestellen</p>
          </div>
        </div>
      </header>

      {/* Category Cards View */}
      {viewMode === 'cards' && (
        <main className="category-cards-container">
          <h2 className="cards-title">Unsere Speisekarte</h2>
          <p className="cards-subtitle">Wählen Sie eine Kategorie aus</p>

          {/* Global Search */}
          <div className="global-search-container">
            <div className="search-box">
              <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/>
                <path d="m21 21-4.35-4.35"/>
              </svg>
              <input
                type="text"
                className="search-input"
                placeholder="Durchsuchen Sie unsere gesamte Speisekarte..."
                value={globalSearchTerm}
                onChange={(e) => setGlobalSearchTerm(e.target.value)}
              />
              {globalSearchTerm && (
                <button
                  className="search-clear"
                  onClick={() => setGlobalSearchTerm('')}
                  aria-label="Suche löschen"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 6L6 18M6 6l12 12"/>
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Global Search Results */}
          {globalSearchTerm.trim() ? (
            <div className="search-results">
              <h3 className="search-results-title">
                Suchergebnisse für "{globalSearchTerm}" ({getGlobalSearchResults().length})
              </h3>
              {getGlobalSearchResults().length > 0 ? (
                <div className="search-results-grid">
                  {getGlobalSearchResults().map((result, index) => (
                    <div key={index} className="search-result-item">
                      <div className="search-result-category">{result.categoryTitle}</div>
                      <h4 className="search-result-name">
                        {result.item.number && <span className="item-number">{result.item.number}. </span>}
                        {result.item.name}
                      </h4>
                      {result.item.description && (
                        <p className="search-result-description">{result.item.description}</p>
                      )}
                      <div className="search-result-footer">
                        {result.item.price && (
                          <span className="search-result-price">{result.item.price.toFixed(2)} €</span>
                        )}
                        {result.item.sizes && (
                          <span className="search-result-sizes">ab {result.item.sizes[0].price.toFixed(2)} €</span>
                        )}
                        <button
                          className="search-result-view"
                          onClick={() => openCategory(result.categoryKey)}
                        >
                          Zur Kategorie →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="search-no-results">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"/>
                    <path d="m21 21-4.35-4.35"/>
                  </svg>
                  <p>Keine Ergebnisse gefunden für "{globalSearchTerm}"</p>
                  <p className="search-no-results-hint">Versuchen Sie es mit anderen Suchbegriffen</p>
                </div>
              )}
            </div>
          ) : (
            <div className="category-cards-grid">
            {sortedCategories.map(([categoryKey, category]) => {
              const categoryImage = getCategoryImage(categoryKey)

              return (
                <div
                  key={categoryKey}
                  className="category-card"
                  onClick={() => openCategory(categoryKey)}
                  data-category={categoryKey}
                >
                  {categoryImage ? (
                    <div className="category-card-image-wrapper">
                      <img src={categoryImage} alt={category.title} className="category-card-image" />
                      <div className="category-card-image-overlay"></div>
                    </div>
                  ) : (
                    <div className="category-card-icon-wrapper">
                      {getCategoryIcon(categoryKey)}
                    </div>
                  )}
                  <div className="category-card-content">
                    <h3 className="category-card-title">{category.title}</h3>
                    {category.description && (
                      <p className="category-card-description">{category.description}</p>
                    )}
                    <div className="category-card-footer">
                      <span className="category-card-count">
                        {category.items.filter(item => item.isAvailable).length} Artikel
                      </span>
                      <svg className="category-card-arrow" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M5 12h14M12 5l7 7-7 7"/>
                      </svg>
                    </div>
                  </div>
                </div>
              )
            })}
            </div>
          )}
        </main>
      )}

      {/* Category Detail View */}
      {viewMode === 'category' && selectedCategory && menuData && menuData[selectedCategory] && (
        <>
          {/* Back Button */}
          <button className="back-to-cards-button" onClick={closeCategory}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
            Zurück zur Übersicht
          </button>

          {/* Category Navigation */}
          <nav className="category-nav">
            <div className="category-nav-content">
              <h3 className="category-nav-title">Andere Kategorien</h3>
              <div className="category-nav-list">
                {sortedCategories.map(([categoryKey, category]) => {
                  return (
                    <button
                      key={categoryKey}
                      data-category={categoryKey}
                      className={`category-nav-button ${selectedCategory === categoryKey ? 'active' : ''}`}
                      onClick={() => openCategory(categoryKey)}
                    >
                      {category.title}
                    </button>
                  )
                })}
              </div>
            </div>
          </nav>

          <main className="menu-container">
            <section className="menu-category" id={selectedCategory}>
              <div className="category-header">
                <h2 className="category-title">{menuData[selectedCategory].title}</h2>
                {menuData[selectedCategory].description && (
                  <p className="category-description">{menuData[selectedCategory].description}</p>
                )}
                {menuData[selectedCategory].note && (
                  <p className="category-note">{menuData[selectedCategory].note}</p>
                )}
              </div>

              {/* Category Search */}
              <div className="category-search-container">
                <div className="search-box">
                  <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"/>
                    <path d="m21 21-4.35-4.35"/>
                  </svg>
                  <input
                    type="text"
                    className="search-input"
                    placeholder={`Durchsuchen Sie ${menuData[selectedCategory].title}...`}
                    value={categorySearchTerm}
                    onChange={(e) => setCategorySearchTerm(e.target.value)}
                  />
                  {categorySearchTerm && (
                    <button
                      className="search-clear"
                      onClick={() => setCategorySearchTerm('')}
                      aria-label="Suche löschen"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 6L6 18M6 6l12 12"/>
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              <div className="menu-items">
                {getFilteredCategoryItems(menuData[selectedCategory].items.filter(item => item.isAvailable)).length > 0 ? (
                  getFilteredCategoryItems(menuData[selectedCategory].items.filter(item => item.isAvailable)).map((item, index) => {
                  const itemAvailable = isItemAvailable(item.name)
                  const isMittagstischItem = item.name.toLowerCase().includes('mittagstisch')

                  return (
                    <article key={index} className={`menu-item ${!itemAvailable ? 'menu-item-disabled' : ''}`}>
                      <div className="item-header">
                        <div className="item-title-row">
                          {item.number && <span className="item-number">#{item.number}</span>}
                          <h3 className="item-name">
                            {item.name} {formatAllergens(item.allergens)}
                          </h3>
                        </div>
                        {item.isAlcoholic && (
                          <span className="alcohol-badge">18+</span>
                        )}
                      </div>

                      {!itemAvailable && isMittagstischItem && (
                        <div className="item-time-restriction">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10"/>
                            <polyline points="12 6 12 12 16 14"/>
                          </svg>
                          <span>Nicht verfügbar (Jetzt: {getCurrentTimeString()} Uhr) • Verfügbar: 11:00-14:00 Uhr</span>
                        </div>
                      )}

                      {item.description && (
                        <p className="item-description">{item.description}</p>
                      )}

                      {item.note && (
                        <p className="item-note">{item.note}</p>
                      )}

                    <div className="item-pricing">
                      {item.sizes && item.sizes.length > 0 ? (
                        <div className="sizes-list">
                          {item.sizes.map((size, sizeIndex) => (
                            <div key={sizeIndex} className="size-option">
                              <span className="size-name">{size.name}</span>
                              <div className="size-actions">
                                <span className="size-price">{formatPrice(size.price)}</span>
                                <button
                                  className="save-button"
                                  onClick={() => itemAvailable && addToSaved(item, selectedCategory, size)}
                                  title={itemAvailable ? "Zum Merkzettel hinzufügen" : "Nicht verfügbar außerhalb der Öffnungszeiten"}
                                  disabled={!itemAvailable}
                                  style={{ opacity: itemAvailable ? 1 : 0.3, cursor: itemAvailable ? 'pointer' : 'not-allowed' }}
                                >
                                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
                                  </svg>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="single-price-row">
                          {item.price && <span className="item-price">{formatPrice(item.price)}</span>}
                          <button
                            className="save-button"
                            onClick={() => itemAvailable && addToSaved(item, selectedCategory)}
                            title={itemAvailable ? "Zum Merkzettel hinzufügen" : "Nicht verfügbar außerhalb der Öffnungszeiten"}
                            disabled={!itemAvailable}
                            style={{ opacity: itemAvailable ? 1 : 0.3, cursor: itemAvailable ? 'pointer' : 'not-allowed' }}
                          >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                    </article>
                  )
                })
                ) : (
                  <div className="search-no-results">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="11" cy="11" r="8"/>
                      <path d="m21 21-4.35-4.35"/>
                    </svg>
                    <p>Keine Ergebnisse gefunden für "{categorySearchTerm}"</p>
                    <p className="search-no-results-hint">Versuchen Sie es mit anderen Suchbegriffen</p>
                  </div>
                )}
              </div>
            </section>
          </main>
        </>
      )}

      {/* Delivery Information */}
      <section id="delivery-info" className="delivery-info">
        <div className="delivery-container">
          <h2 className="delivery-title">Liefergebiete & Mindestbestellwerte</h2>

          <div className="delivery-grid">
            <div className="delivery-zone free">
              <div className="zone-badge">Kostenlos</div>
              <p className="zone-areas">24306 Plön</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">10€</div>
              <p className="zone-areas">24306 Bösdorf, Rathjesdorf, Sandkaten, Theresienhof, Stadtheide, Kleinmeinsdorf, Lebrade, Rixdorf, Wittmoldt | 24326 Acheberg, Dersau</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">15€</div>
              <p className="zone-areas">23714 Malente</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">20€</div>
              <p className="zone-areas">24329 Dannau</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">30€</div>
              <p className="zone-areas">23701 Eutin, 23715 Bosau, 24211 Honigsee, 24238 Lammershagen, 24321 Behrensdorf</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">35€</div>
              <p className="zone-areas">24601 Belau</p>
            </div>

            <div className="delivery-zone">
              <div className="zone-badge">40€</div>
              <p className="zone-areas">24638 Schmalensee</p>
            </div>
          </div>

          <div id="pickup-bonus" className="pickup-bonus">
            <h3 className="bonus-title">Selbstabholer-Bonus</h3>
            <p className="bonus-text">Bei jeder Bestellung einen Stempel sammeln.</p>
            <p className="bonus-text">Und sichere dir zwischendurch tolle Rabatte!*</p>
            <p className="bonus-note">*Nur für Selbstabholer</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="footer">
        <div className="footer-content">
          <div className="footer-logo">
            <img src="/oro-logo.png" alt="ORO Pizza Logo" className="footer-logo-img" />
          </div>

          <div className="footer-grid">
            {/* Contact Information */}
            <div className="footer-section">
              <h3 className="footer-section-title">Kontakt</h3>
              <div className="footer-contact">
                <div className="contact-item">
                  <svg className="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  <a href="tel:045227895784" className="contact-link">04522 7895784</a>
                </div>
                <div className="contact-item">
                  <svg className="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                  </svg>
                  <span>Bahnhofstr. 14, 24306 Plön</span>
                </div>
                <div className="contact-item">
                  <svg className="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                  </svg>
                  <a href="https://www.oropizza.de" target="_blank" rel="noopener noreferrer" className="contact-link">www.oropizza.de</a>
                </div>
                <div className="contact-item">
                  <svg className="contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                  <a href="mailto:kontakt@oropizza.de" className="contact-link">kontakt@oropizza.de</a>
                </div>
              </div>
            </div>

            {/* Opening Hours */}
            <div className="footer-section">
              <h3 className="footer-section-title">Öffnungszeiten</h3>
              <div className="opening-hours">
                <div className="hours-item">
                  <svg className="hours-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"/>
                    <polyline points="12 6 12 12 16 14"/>
                  </svg>
                  <div>
                    <p className="hours-label">Mo-So & Feiertage</p>
                    <p className="hours-time">10:45 - 22:45</p>
                  </div>
                </div>
                <div className="hours-item delivery">
                  <svg className="hours-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="1" y="3" width="15" height="13"/>
                    <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
                    <circle cx="5.5" cy="18.5" r="2.5"/>
                    <circle cx="18.5" cy="18.5" r="2.5"/>
                  </svg>
                  <div>
                    <p className="hours-label">Lieferzeiten</p>
                    <p className="hours-time">11:00 - 22:45</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Allergen Information - Compact Version */}
          {allergenData && (
            <div id="allergen-info" className="footer-allergens">
              <div className="footer-allergens-section">
                <h4 className="footer-allergens-title">Allergene:</h4>
                <div className="footer-allergens-list">
                  {Object.entries(allergenData.letters).map(([code, description]) => (
                    <span key={code} className="footer-allergen-item">
                      <strong>{code}</strong> = {description}
                    </span>
                  ))}
                </div>
              </div>
              <div className="footer-allergens-section">
                <h4 className="footer-allergens-title">Zusatzstoffe:</h4>
                <div className="footer-allergens-list">
                  {Object.entries(allergenData.numbers).map(([code, description]) => (
                    <span key={code} className="footer-allergen-item">
                      <strong>{code}</strong> = {description}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="footer-bottom">
            <p className="footer-text">© 2024 ORO Pizza. Alle Rechte vorbehalten.</p>
          </div>
        </div>
      </footer>

      {/* Saved Items Floating Button */}
      <div className="saved-items-container">
        <button
          className="saved-items-button"
          onClick={() => {
            console.log('Merkzettel button clicked, items:', savedItems.length)
            setShowSavedList(true)
          }}
          title="Merkzettel anzeigen"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
          </svg>
          <span className="saved-count">{savedItems.length}</span>
        </button>
        <span className="saved-label">Merkzettel</span>
      </div>

      {/* Saved Items Modal */}
      {showSavedList && (
        <div className="modal-overlay" onClick={() => setShowSavedList(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Mein Merkzettel</h2>
              <button className="modal-close" onClick={() => setShowSavedList(false)}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="modal-body">
              {savedItems.length === 0 ? (
                <p className="empty-message">Keine Artikel im Merkzettel</p>
              ) : (
                <>
                  <div className="saved-items-list">
                    {savedItems.map((item, index) => (
                      <div key={index} className="saved-item">
                        <div className="saved-item-info">
                          <div className="saved-item-name">
                            {item.number && <span className="saved-item-number">#{item.number}</span>}
                            <span>{item.name}</span>
                          </div>
                          {item.size && <div className="saved-item-size">{item.size}</div>}
                          <div className="saved-item-price">{formatPrice(item.price)}</div>
                        </div>
                        <button
                          className="remove-button"
                          onClick={() => removeFromSaved(index)}
                          title="Entfernen"
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="modal-footer">
                    <div className="total-price">
                      <span>Gesamt:</span>
                      <span className="total-amount">{formatPrice(getTotalPrice())}</span>
                    </div>
                    <div className="modal-actions">
                      <button className="clear-button" onClick={clearSavedItems}>
                        Alle löschen
                      </button>
                      <button className="call-button-modal" onClick={() => {
                        setShowSavedList(false)
                        handleCall()
                      }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                        </svg>
                        Jetzt anrufen & bestellen
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {showToast && (
        <div className="toast-notification">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
          {toastMessage}
        </div>
      )}
    </div>
  )
}

export default App
