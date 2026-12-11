
import { useState } from "react";
import { Package } from "lucide-react";



export default function ProductImage({ src, name, className = "" }) {
  const [imageError, setImageError] = useState(false);

  const showImage = src && !imageError;

  return (
    <div className={`product-image ${className}`}>
      {showImage ? (
        <img
          src={src}
          alt={name || "Product"}
          onError={() => setImageError(true)}
        />
      ) : (
        <div className="product-image-placeholder">
          <Package size={22} />
        </div>
      )}
    </div>
  );
}
