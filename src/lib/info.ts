export const INFO: Record<string, {label: string; title: string; description: string; sections: [string,string][]}> = {
  about: {
    label: 'About', title: 'About Downly, PDF Tools and Video Downloads',
    description: 'Learn how Downly processes PDFs in your browser, checks video links and finds public-domain copies on Wikimedia Commons.',
    sections: [
      ['What Downly does', 'Downly is a free collection of browser tools for PDF documents and supported video downloads. You do not need a Downly account.'],
      ['PDF tools', 'Edit existing text, recognize scanned words with OCR, merge files or convert documents. Your PDF stays on your device. Some tools download language data before they run.'],
      ['Video sources', 'For YouTube video links, Downly checks the credit, license and file details of copies on Wikimedia Commons. It verifies the file size and checksum before saving. Check the linked source page for the original credits. Server downloads for YouTube and Instagram depend on platform access.'],
      ['What it cannot do', 'Downly cannot unlock private media, save entire playlists or restore quality lost during an upload. Availability depends on source access and processing capacity.'],
      ['Independence', 'Downly is independent and is not affiliated with or endorsed by Instagram, Meta, Google or YouTube.'],
    ],
  },
  contact: {
    label: 'Contact', title: 'Contact Downly and Report a Download Problem',
    description: 'Report a Downly problem through the public project tracker. See what information helps diagnose a download error and what to keep out of public posts.',
    sections: [
      ['Report a problem', 'Use the project’s GitHub Issues link below. Include your browser, device, platform, selected format and the step that failed. Describe what happened without attaching media.'],
      ['Keep personal details private', 'GitHub issues are public. Do not include passwords, private URLs, temporary file links, cookies, identity documents or personal contact details. For a rights concern, read the copyright page first.'],
    ],
  },
  privacy: {
    label: 'Privacy', title: 'Privacy, Temporary Files and Download History',
    description: 'See how Downly processes submitted video URLs, temporary media and local download history. Learn what clearing history removes and how to manage browser data.',
    sections: [
      ['Submitted links', 'For a public-domain search, your browser sends the YouTube ID to Wikimedia Commons and retrieves matching files from Wikimedia. Server downloads send the URL to Downly for analysis and file preparation. The worker requests media from the source platform. Hosting and network providers may process IP addresses, request metadata and diagnostic logs. Never submit confidential links.'],
      ['History on this device', 'Downly keeps up to 15 recent completed jobs in browser local storage, including source links, titles, thumbnails, formats and filenames. Select Clear History or clear site data to remove them. This does not delete files you saved or erase server logs.'],
      ['Temporary files', 'A completed job link expires after 30 minutes. Cleanup runs separately. Only the browser that started the job can check it or retrieve the file. A secure, HTTP-only cookie for that job lasts up to one hour. Clearing cookies removes access. Keep the link private.'],
      ['Third parties', 'Loading previews may contact the source image host. Downly is non-commercial and does not serve ads. PDF tools run locally. Language models can download from Hugging Face and URL import contacts Wikipedia. Those services see your network request, not your uploaded PDF. With consent, optional analytics can report tool activity, whether a tool search found results and download actions. These events exclude document contents, filenames, search terms, pasted links and titles. Use browser controls to manage stored data.'],
    ],
  },
  terms: {
    label: 'Terms', title: 'Terms of Use for Downly Video and PDF Tools',
    description: 'Read the conditions for using Downly with authorized public media, including platform rules, source restrictions and responsible use of temporary files.',
    sections: [
      ['Permitted use', 'Only submit media you own or have permission to download. Follow applicable law and the source platform’s terms. Public availability alone does not grant permission to copy or redistribute a video.'],
      ['Documents','Work only with documents you are authorised to process. Use the correct password to unlock a PDF. Keep originals and review OCR, summaries and translations before relying on them.'],
      ['Access limits', 'Do not attempt to bypass sign-in, payment, regional, copyright or other access restrictions. Avoid automated bulk requests and repeated retries when the service is busy.'],
      ['Files and availability', 'Save authorized files promptly. The service is not a backup system. Formats, source availability and processing times can change.'],
    ],
  },
  copyright: {
    label: 'Copyright', title: 'Copyright Concerns and Removal Requests',
    description: 'Find out how to report a copyright concern involving Downly, distinguish temporary files from source posts and avoid sharing sensitive details publicly.',
    sections: [
      ['Source media', 'The original video stays with its source platform. To request removal of an original post, use that platform’s copyright reporting process. Downly cannot remove a post from another service.'],
      ['Report a Downly concern', 'For material on Downly, open a public GitHub issue identifying the affected public Downly page and briefly describing the concern. For a temporary file, request private follow-up without posting the file URL or personal information.'],
      ['Formal notices', 'The public issue tracker is for initial contact. It is not a designated legal notice channel. Do not post legal documents or signatures there.'],
    ],
  },
  disclaimer: {
    label: 'Disclaimer', title: 'Downly Disclaimer and Media Quality Limits',
    description: 'Understand Downly’s independence from source platforms, how video resolution and audio quality vary, and why download options can change between requests.',
    sections: [
      ['Platform names', 'Downly is an independent tool. Instagram, Meta, Google and YouTube do not sponsor or endorse it. Their names identify the sources that the tool can process.'],
      ['Quality and availability', 'A listed bitrate is an encoding target. A resolution label groups available streams. Check the listed dimensions, final playback and file size before relying on a copy.'],
      ['Your permissions', 'The ability to prepare a file does not establish that you can use or publish it. Check the original terms and obtain permission where necessary.'],
    ],
  },
};
