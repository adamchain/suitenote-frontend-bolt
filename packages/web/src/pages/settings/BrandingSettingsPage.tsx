import { useState, useRef, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import {
  useBranding,
  useUploadLogo,
  useDeleteLogo,
} from '../../services/settings.api';
import { getUploadUrl } from '../../services/api';
import { toast } from '../../stores/notificationStore';
import { Image, Trash, Upload } from '@phosphor-icons/react';

export default function BrandingSettingsPage() {
  const { data: branding, isLoading: brandingLoading } = useBranding();
  const uploadLogo = useUploadLogo();
  const deleteLogo = useDeleteLogo();

  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Set logo preview from existing branding
  useEffect(() => {
    if (branding?.logoUrl) {
      setLogoPreview(getUploadUrl(branding.logoUrl));
    }
  }, [branding]);

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Icon must be less than 5MB');
      return;
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/svg+xml', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Only image files are allowed (JPEG, PNG, GIF, SVG, WebP)');
      return;
    }

    // Show preview immediately
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    try {
      await uploadLogo.mutateAsync(file);
      toast.success('Icon uploaded successfully');
    } catch (error) {
      setLogoPreview(getUploadUrl(branding?.logoUrl) || null);
      toast.error('Failed to upload icon');
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDeleteLogo = async () => {
    if (!branding?.logoUrl) return;

    try {
      await deleteLogo.mutateAsync();
      setLogoPreview(null);
      toast.success('Icon removed');
    } catch (error) {
      toast.error('Failed to remove icon');
    }
  };

  if (brandingLoading) {
    return <PageLoader />;
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Branding</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customize your business icon. This will appear in the sidebar and throughout the app.
        </p>
      </div>

      {/* Icon Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Image className="h-5 w-5" />
            Business Icon
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-6">
            {/* Icon Preview */}
            <div className="w-32 h-32 rounded-lg border-2 border-dashed border-border flex items-center justify-center bg-card overflow-hidden">
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt="Business icon"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center text-muted-foreground">
                  <Image className="h-10 w-10 mx-auto mb-1" />
                  <span className="text-xs">No icon</span>
                </div>
              )}
            </div>

            {/* Upload Controls */}
            <div className="flex-1">
              <p className="text-sm text-muted-foreground mb-3">
                Upload your business icon. Recommended size: 512x512px or larger.
                Supported formats: JPEG, PNG, GIF, SVG, WebP. Max size: 5MB.
              </p>
              <div className="flex gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/svg+xml,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                  id="logo-upload"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                  isLoading={uploadLogo.isPending}
                  leftIcon={<Upload className="h-4 w-4" />}
                >
                  {logoPreview ? 'Change Icon' : 'Upload Icon'}
                </Button>
                {logoPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleDeleteLogo}
                    isLoading={deleteLogo.isPending}
                    leftIcon={<Trash className="h-4 w-4" />}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
