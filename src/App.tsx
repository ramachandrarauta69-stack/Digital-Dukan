import { useState, useEffect, ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShoppingBag, Share2, MessageCircle, Copy, Check, Store, ArrowRight, Package, Tag, Plus, Trash2, ChevronRight, Loader2, AlertCircle, Image as ImageIcon, X } from 'lucide-react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './lib/firebase';

interface Product {
  id: string;
  name: string;
  originalPrice: string;
  discountedPrice: string;
  imageUrl: string;
}

interface ShopData {
  shopName: string;
  whatsapp: string;
  products: Product[];
}

// Compact format for shorter URLs
interface CompactData {
  s: string; // shopName
  w: string; // whatsapp
  p: {
    n: string; // name
    o: string; // originalPrice
    d: string; // discountedPrice
    i: string; // imageUrl
  }[];
}

export default function App() {
  const [data, setData] = useState<ShopData | null>(null);
  const [isCreatorMode, setIsCreatorMode] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [shopName, setShopName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [products, setProducts] = useState<Product[]>([
    { id: '1', name: '', originalPrice: '', discountedPrice: '', imageUrl: '' }
  ]);
  
  const [copied, setCopied] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    const loadStore = async () => {
      const params = new URLSearchParams(window.location.search);
      const id = params.get('id');
      const encodedData = params.get('data');

      if (id) {
        try {
          setIsLoading(true);
          const docRef = doc(db, 'stores', id);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            setData(docSnap.data() as ShopData);
            setIsCreatorMode(false);
          } else {
            setError('Shop not found. It might have been deleted.');
            setIsCreatorMode(true);
          }
        } catch (e) {
          console.error('Failed to load shop', e);
          setError('Failed to connect to the store.');
        } finally {
          setIsLoading(false);
        }
      } else if (encodedData) {
        // Fallback for legacy links
        try {
          const decodedString = decodeURIComponent(escape(window.atob(encodedData)));
          const raw = JSON.parse(decodedString);
          
          let decodedData: ShopData;
          if (raw.s && raw.p) {
             const compact = raw as CompactData;
             decodedData = {
               shopName: compact.s,
               whatsapp: compact.w,
               products: compact.p.map((p, idx) => ({
                 id: String(idx),
                 name: p.n,
                 originalPrice: p.o,
                 discountedPrice: p.d,
                 imageUrl: p.i
               }))
             };
          } else {
             decodedData = raw as ShopData;
          }

          setData(decodedData);
          setIsCreatorMode(false);
        } catch (e) {
          console.error('Failed to decode legacy data', e);
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsCreatorMode(true);
        setIsLoading(false);
      }
    };

    loadStore();
  }, []);

  const addProduct = () => {
    setProducts([...products, { id: Math.random().toString(36).substr(2, 9), name: '', originalPrice: '', discountedPrice: '', imageUrl: '' }]);
  };

  const removeProduct = (id: string) => {
    if (products.length > 1) {
      setProducts(products.filter(p => p.id !== id));
    }
  };

  const updateProduct = (id: string, field: keyof Product, value: string) => {
    setProducts(products.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const handleFileUpload = (id: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Resize image to max 500x500 to keep Firestore document size small
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const max = 400;

        if (width > height) {
          if (width > max) {
            height *= max / width;
            width = max;
          }
        } else {
          if (height > max) {
            width *= max / height;
            height = max;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        
        // Use quality 0.5 to keep size very small for faster performance
        const dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        updateProduct(id, 'imageUrl', dataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const generateShopPage = async () => {
    if (!shopName || !whatsapp || products.some(p => !p.name)) {
      setError('Please fill in Shop Name, WhatsApp, and all Product Names.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    try {
      setIsGenerating(true);
      setError(null);
      console.log('--- Generating Shop Link ---');
      
      const storeId = Math.random().toString(36).substring(2, 8).toUpperCase();
      console.log('Generated ID:', storeId);

      const payload = {
        shopName,
        whatsapp,
        products: products.map(p => ({
          name: p.name,
          originalPrice: p.originalPrice,
          discountedPrice: p.discountedPrice,
          imageUrl: p.imageUrl
        })),
        createdAt: serverTimestamp()
      };

      console.log('Payload size estimate (chars):', JSON.stringify(payload).length);
      
      if (JSON.stringify(payload).length > 800000) {
        throw new Error('Store data is too large. Please use smaller images or fewer products.');
      }

      console.log('Calling Firestore setDoc...');
      // Set a reasonble timeout for the database call
      const savePromise = setDoc(doc(db, 'stores', storeId), payload);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Database timed out. Please check your internet connection.')), 15000)
      );

      await Promise.race([savePromise, timeoutPromise]);
      console.log('✅ Store saved successfully!');

      const newUrl = `${window.location.origin}${window.location.pathname}?id=${storeId}`;
      setGeneratedUrl(newUrl);
      window.history.pushState({}, '', newUrl);
      
      // Sync internal display state
      setData({
        shopName,
        whatsapp,
        products
      });

      // Scroll to preview on mobile
      if (window.innerWidth < 1024) {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      }
    } catch (e: any) {
      console.error('Generation failed', e);
      setError(`Failed to save store: ${e.message || 'Unknown error'}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    const url = generatedUrl || window.location.href;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    const shareUrl = generatedUrl || window.location.href;
    const shareData = {
      title: data?.shopName || shopName || 'Digital Dukan',
      text: `Visit our online shop: ${data?.shopName || shopName}`,
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') {
          copyToClipboard();
        }
      }
    } else {
      copyToClipboard();
    }
  };

  const openWhatsApp = (product: Product) => {
    if (!data) return;
    const cleanNumber = data.whatsapp.replace(/\D/g, '');
    const number = cleanNumber.startsWith('91') ? cleanNumber : `91${cleanNumber}`;
    const text = encodeURIComponent(`Hello ${data.shopName}, I want to buy ${product.name} for ₹${product.discountedPrice}. Please confirm my order!`);
    window.open(`https://wa.me/${number}?text=${text}`, '_blank');
  };

  const calculateDiscount = (orig: string, disc: string) => {
    const o = parseFloat(orig);
    const d = parseFloat(disc);
    if (isNaN(o) || isNaN(d) || o <= d) return 0;
    return Math.round(((o - d) / o) * 100);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
        >
          <Loader2 className="w-10 h-10 text-indigo-600" />
        </motion.div>
      </div>
    );
  }

  if (error && !isCreatorMode) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-sm w-full text-center space-y-4">
          <div className="p-3 bg-red-50 rounded-full w-fit mx-auto">
            <AlertCircle className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-slate-800">Oops!</h2>
          <p className="text-slate-500">{error}</p>
          <button 
            onClick={() => { setIsCreatorMode(true); setError(null); }}
            className="w-full bg-indigo-600 text-white py-3 rounded-2xl font-bold"
          >
            Create Your Own Shop
          </button>
        </div>
      </div>
    );
  }

  if (!isCreatorMode && data) {
    return (
      <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-10">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md mx-auto bg-white min-h-screen shadow-xl"
        >
          <header className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/90 backdrop-blur-md z-10 px-6">
            <div className="flex items-center gap-2">
              <Store className="w-6 h-6 text-indigo-600" />
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">{data.shopName}</h1>
            </div>
            <button 
              onClick={handleShare}
              className={`p-2 rounded-full transition-all ${copied ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {copied ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
            </button>
          </header>

          <main className="p-4 space-y-8">
            <div className="flex items-center gap-2 text-slate-500 font-medium px-2">
              <ShoppingBag className="w-4 h-4" />
              <span>Available Products</span>
            </div>

            <div className="grid grid-cols-1 gap-6">
              {data.products.map((product) => {
                 const discountPercent = calculateDiscount(product.originalPrice, product.discountedPrice);
                 return (
                  <motion.div 
                    key={product.id}
                    className="group bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow"
                  >
                    <div className="aspect-square relative overflow-hidden bg-slate-50">
                      {product.imageUrl ? (
                        <img 
                          src={product.imageUrl} 
                          alt={product.name} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-200">
                          <Package className="w-12 h-12 mb-2" />
                        </div>
                      )}
                      {discountPercent > 0 && (
                        <div className="absolute top-4 right-4 bg-red-500 text-white text-xs font-black px-3 py-1.5 rounded-full shadow-lg">
                          {discountPercent}% OFF
                        </div>
                      )}
                    </div>

                    <div className="p-5 space-y-4">
                      <div className="space-y-1">
                        <h2 className="text-xl font-bold text-slate-900 line-clamp-1">{product.name}</h2>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-black text-green-600">₹{product.discountedPrice}</span>
                          {product.originalPrice && (
                            <span className="text-sm text-slate-400 line-through font-medium">₹{product.originalPrice}</span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => openWhatsApp(product)}
                        className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-green-100"
                      >
                        <MessageCircle className="w-5 h-5" />
                        Order Now
                      </button>
                    </div>
                  </motion.div>
                 )
              })}
            </div>
          </main>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 p-4 md:p-8">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
        
        <motion.div 
          initial={{ opacity: 0, x: -25 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white rounded-[2.5rem] shadow-2xl p-6 md:p-10 space-y-10 border border-slate-100"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-indigo-600">
              <div className="p-2 bg-indigo-50 rounded-lg">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <span className="font-bold tracking-[0.2em] text-xs uppercase">Premium Builder</span>
            </div>
            <h1 className="text-5xl font-black text-slate-900 tracking-tight">Digital Dukan</h1>
            <p className="text-slate-500 text-lg">Create a professional multi-product store in seconds.</p>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-red-50 border border-red-100 p-4 rounded-2xl flex items-start gap-3 text-red-600 shadow-sm"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="text-sm font-medium">{error}</div>
                <button onClick={() => setError(null)} className="ml-auto p-1 hover:bg-red-100 rounded-full transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {generatedUrl && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-green-50 border-2 border-green-200 p-6 rounded-3xl space-y-4 shadow-lg shadow-green-100/50"
              >
                <div className="flex items-center gap-3 text-green-700">
                  <div className="p-2 bg-green-100 rounded-xl">
                    <Check className="w-5 h-5" />
                  </div>
                  <h3 className="font-black text-lg">Shop Published!</h3>
                </div>
                
                <div className="flex flex-col sm:flex-row gap-3">
                  <button 
                    onClick={copyToClipboard}
                    className="flex-grow bg-white border-2 border-green-200 text-green-700 px-5 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-green-100 transition-all"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Link Copied' : 'Copy Shop Link'}
                  </button>
                  <button 
                    onClick={handleShare}
                    className="flex-grow bg-indigo-600 text-white px-5 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all shadow-md"
                  >
                    <Share2 className="w-4 h-4" />
                    Share Shop
                  </button>
                </div>
                <p className="text-[10px] text-green-600/70 font-bold text-center">Share this link with your customers on WhatsApp!</p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-8">
            <section className="space-y-6">
              <div className="flex items-center gap-4">
                 <div className="flex-grow h-px bg-slate-100" />
                 <span className="text-[10px] font-black text-slate-300 tracking-[0.3em] uppercase">Shop Details</span>
                 <div className="flex-grow h-px bg-slate-100" />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Shop Name</label>
                  <input
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className="w-full px-5 py-4 rounded-2xl border-2 border-slate-100 focus:border-indigo-500 focus:outline-none transition-all text-slate-800 font-medium"
                    placeholder="e.g. Fresh Fruits Corner"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">WhatsApp (+91)</label>
                  <input
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full px-5 py-4 rounded-2xl border-2 border-slate-100 focus:border-indigo-500 focus:outline-none transition-all text-slate-800 font-medium"
                    placeholder="9999988888"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-6">
              <div className="flex items-center justify-between">
                 <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-slate-300 tracking-[0.3em] uppercase">Products</span>
                    <span className="bg-slate-100 text-slate-500 text-[10px] font-bold px-2 py-0.5 rounded-full">{products.length}</span>
                 </div>
                 <button 
                  onClick={addProduct}
                  className="flex items-center gap-2 text-indigo-600 text-xs font-bold hover:bg-indigo-50 px-3 py-2 rounded-xl transition-colors"
                 >
                   <Plus className="w-4 h-4" /> Add Product
                 </button>
              </div>

              <div className="space-y-8">
                {products.map((product, index) => (
                  <motion.div 
                    key={product.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 space-y-6 relative"
                  >
                    <div className="flex items-center justify-between">
                       <span className="bg-indigo-600 text-white text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full leading-none">
                         {index + 1}
                       </span>
                       {products.length > 1 && (
                         <button 
                          onClick={() => removeProduct(product.id)}
                          className="text-slate-300 hover:text-red-500 transition-colors"
                         >
                           <Trash2 className="w-4 h-4" />
                         </button>
                       )}
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Product Name</label>
                        <input
                          value={product.name}
                          onChange={(e) => updateProduct(product.id, 'name', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none bg-white text-sm font-medium"
                          placeholder="e.g. Royal Gala Apples"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Original Price</label>
                          <input
                            type="number"
                            value={product.originalPrice}
                            onChange={(e) => updateProduct(product.id, 'originalPrice', e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none bg-white text-sm font-medium"
                            placeholder="₹999"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Offer Price</label>
                          <input
                            type="number"
                            value={product.discountedPrice}
                            onChange={(e) => updateProduct(product.id, 'discountedPrice', e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-green-200 focus:border-green-500 focus:outline-none bg-green-50/20 text-sm font-bold text-green-700"
                            placeholder="₹499"
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Product Image</label>
                        
                        {product.imageUrl ? (
                          <div className="relative w-24 h-24 rounded-2xl overflow-hidden border-2 border-indigo-100 group">
                            <img src={product.imageUrl} className="w-full h-full object-cover" />
                            <button 
                              onClick={() => updateProduct(product.id, 'imageUrl', '')}
                              className="absolute top-1 right-1 bg-white/90 p-1 rounded-full text-red-500 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-3">
                            <label className="flex-grow flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed border-slate-200 rounded-2xl hover:border-indigo-300 hover:bg-indigo-50/30 transition-all cursor-pointer group">
                              <input 
                                type="file" 
                                accept="image/*" 
                                className="hidden" 
                                onChange={(e) => handleFileUpload(product.id, e)} 
                              />
                              <div className="p-2 bg-slate-50 rounded-lg group-hover:bg-white transition-colors">
                                <ImageIcon className="w-5 h-5 text-slate-400 group-hover:text-indigo-500" />
                              </div>
                              <span className="text-[10px] font-bold text-slate-400 group-hover:text-indigo-600">Select from Gallery</span>
                            </label>
                            <div className="w-full flex items-center gap-3">
                              <div className="h-px flex-grow bg-slate-100" />
                              <span className="text-[8px] font-black text-slate-300 uppercase">Or</span>
                              <div className="h-px flex-grow bg-slate-100" />
                            </div>
                            <input
                              value={product.imageUrl}
                              onChange={(e) => updateProduct(product.id, 'imageUrl', e.target.value)}
                              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none bg-white text-[11px] font-medium"
                              placeholder="Paste a direct image link here..."
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          </div>

          <button
            onClick={generateShopPage}
            disabled={isGenerating}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 text-white py-5 rounded-[1.5rem] font-black text-xl flex items-center justify-center gap-3 transition-all active:scale-95 shadow-xl shadow-indigo-100 group disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin" />
                Finalizing Shop...
              </>
            ) : (
              <>
                Generate Shop Link
                <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="lg:sticky lg:top-8 space-y-8"
        >
          <div className="flex items-center justify-between px-4">
            <h2 className="text-xl font-black text-slate-800 flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              Your Shop Link
            </h2>
            
            <AnimatePresence>
              {generatedUrl && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  onClick={handleShare}
                  className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-black text-sm transition-all shadow-lg ${
                    copied ? 'bg-green-600 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {copied ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
                  {copied ? 'Link Copied!' : 'Direct Share'}
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div className="relative mx-auto w-[320px] h-[640px] bg-slate-900 rounded-[3.5rem] shadow-2xl p-2 border-[8px] border-slate-800 ring-4 ring-slate-100">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-900 rounded-b-3xl z-20" />
            
            <div className="bg-white w-full h-full rounded-[2.8rem] overflow-hidden relative flex flex-col pt-6">
              <div className="px-4 py-3 border-b border-slate-50 flex items-center justify-center gap-2">
                <Store className="w-4 h-4 text-indigo-600" />
                <span className="text-[10px] font-black truncate max-w-[140px] tracking-tight uppercase">
                  {shopName || 'Your Shop'}
                </span>
              </div>
              
              <div className="flex-grow p-4 space-y-6 overflow-y-auto no-scrollbar">
                {products.map((p, idx) => (
                  <div key={idx} className="space-y-3 bg-white p-2 rounded-2xl border border-slate-50 shadow-sm">
                    <div className="aspect-square rounded-xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center">
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <Package className="w-8 h-8 text-slate-100" />
                      )}
                    </div>
                    <div className="space-y-1 px-1">
                      <h3 className="font-bold text-sm text-slate-900 truncate">{p.name || 'Product ' + (idx + 1)}</h3>
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-black text-green-600">₹{p.discountedPrice || '0'}</span>
                        {p.originalPrice && <span className="text-[10px] text-slate-400 line-through font-bold">₹{p.originalPrice}</span>}
                      </div>
                    </div>
                    <div className="bg-[#25D366] text-white py-2.5 rounded-xl font-black text-[10px] flex items-center justify-center gap-1.5 opacity-50 cursor-not-allowed">
                      <MessageCircle className="w-3.5 h-3.5" /> Order
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

