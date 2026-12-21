import React, { useRef, useState } from 'react'
import { ArrowRight, Check, Plus, RotateCcw, Search, ShoppingCart, User, Zap } from 'lucide-react'
import { formatVND } from './productsVi'
import photo from './retrospot.png'
import './home.css'

export function Bag({ small = false }) {
  return <img src={photo} className={small ? 'bag lunch' : 'bag tote'}
    alt={small ? 'Túi đựng hộp cơm chấm bi đỏ' : 'Túi mua sắm chấm bi đỏ'} />
}

function Artwork({ index }) {
  return <span className={'artwork art-'+index}>
    {index !== 2 && <Bag/>}
    {index !== 1 && <Bag small/>}
  </span>
}

export default function ShopHome({ totalCount, openCart, browse, bundle, buy }) {
  const [index, setIndex] = useState(0)
  const start = useRef(null)
  const slides = [
    ['BỘ ĐÔI CHẤM BI', 'XEM BỘ TÚI', () => browse('', 'BUNDLE')],
    ['TÚI MUA SẮM', 'XEM SẢN PHẨM', () => browse('85099B')],
    ['TÚI ĐỰNG HỘP CƠM', 'XEM SẢN PHẨM', () => browse('20725')],
  ]
  const [title, action, visit] = slides[index]
  return <div className="shop-home">
    <header>
      <span className="avatar"><User size={22}/></span>Chào bạn mới!
      <button aria-label={'Giỏ hàng, '+totalCount+' sản phẩm'} onClick={openCart}>
        <ShoppingCart size={19}/>{totalCount > 0 && <b>{totalCount}</b>}
      </button>
    </header>
    <h1>Khám phá quà tặng<br/>và đồ dùng nhà bếp</h1>
    <form onSubmit={e => { e.preventDefault(); browse(e.currentTarget.elements.query.value) }}>
      <button aria-label="Tìm kiếm"><Search size={18}/></button>
      <input name="query" type="search" placeholder="Tìm quà tặng, túi, giấy gói..." aria-label="Tên sản phẩm"/>
    </form>
    <section className="deck" aria-label="Bộ sưu tập"
      onTouchStart={e => { start.current = e.touches[0].clientX }}
      onTouchEnd={e => {
        const dx = e.changedTouches[0].clientX - start.current
        if (Math.abs(dx) > 40) setIndex((index + slides.length - Math.sign(dx)) % slides.length)
      }}>
      {[-1,1].map(dir => {
        const next = (index + slides.length + dir) % slides.length
        return <button key={dir} className={dir < 0 ? 'edge prev' : 'edge next'} aria-label={slides[next][0]} onClick={() => setIndex(next)}>
          <span className="peek"><Artwork index={next}/></span>
        </button>
      })}
      <div className={'feature theme-'+index} aria-live="polite">
        <Artwork index={index}/>
        <h2>{title}</h2>
        <button className="primary" onClick={visit}>{action}<ArrowRight size={16}/></button>
      </div>
    </section>
    <div className="benefits"><Check/>Chính hãng<i/><Zap/>Giao 2 giờ<i/><RotateCcw/>Đổi trả 30 ngày</div>
    <section className="bundle">
      <div className="bundle-top">
        <h2>Combo mua kèm</h2>
        <strong>Tiết kiệm {formatVND(bundle.saving)}</strong>
      </div>
      <h3>Túi mua sắm + Túi đựng hộp cơm</h3>
      <div className="pair">
        <div className="items"><Bag/><Plus size={16}/><Bag small/></div>
        <div className="offer">
          <div>{formatVND(bundle.price - bundle.saving)} <del>{formatVND(bundle.price)}</del></div>
          <button className="primary" onClick={buy}>MUA COMBO<ArrowRight size={16}/></button>
        </div>
      </div>
    </section>
  </div>
}
