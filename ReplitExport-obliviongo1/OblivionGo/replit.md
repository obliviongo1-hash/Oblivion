# OblivionGo - Ride-Sharing Platform

## Overview

OblivionGo is a comprehensive ride-sharing platform designed for Moldova, featuring real-time ride matching, multi-role user management, and secure document handling. The platform supports three distinct user roles (clients, drivers, and admins) with role-based access control and includes features like WebSocket-based real-time communication, file upload capabilities, and multilingual support (Romanian, Russian, English).

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes

### OpenStreetMap Routing with Dynamic Pricing (September 14, 2025)
- **OpenStreetMap Integration**: Replaced Google Maps dependency with free OpenStreetMap routing using OSRM (Open Source Routing Machine)
- **Real Route Calculations**: Precise distance and travel time calculation using actual road networks instead of estimates
- **Dynamic Pricing Formula**: Implemented accurate pricing based on real route data: `(baseFare + km*perKmRate + minutes*perMinuteWait) * dynamicMultiplier`
- **Auto-Location Detection**: GPS-based automatic pickup location detection for improved user experience
- **Route Information Display**: Real-time route details showing distance, estimated time, and calculated price
- **Robust Fallback System**: Haversine distance calculation when routing service unavailable
- **Enhanced UI**: Route information panel with live pricing updates for all vehicle types

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript and Vite for fast development
- **UI Framework**: Shadcn/ui components with Radix UI primitives for accessible, customizable components
- **Styling**: Tailwind CSS with CSS custom properties for theming
- **State Management**: TanStack React Query for server state management and caching
- **Routing**: Wouter for lightweight client-side routing
- **Form Handling**: React Hook Form with Zod validation for type-safe forms

### Backend Architecture
- **Runtime**: Node.js with Express.js server framework
- **Language**: TypeScript with strict type checking
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Real-time Communication**: WebSocket integration for live ride updates and chat functionality
- **Authentication**: Custom Replit authentication system with session management
- **File Storage**: Google Cloud Storage integration with custom ACL (Access Control List) policies

### Database Design
- **ORM**: Drizzle with PostgreSQL adapter for type-safe queries and migrations
- **Schema**: Comprehensive schema including users, rides, driver documents, pricing configuration, and chat messages
- **Relationships**: Proper foreign key relationships between entities
- **Enums**: Database-level enums for user roles, ride statuses, vehicle types, and document statuses

### Authentication & Authorization
- **Auth Provider**: Replit OpenID Connect integration with passport.js strategy
- **Session Management**: PostgreSQL-backed session storage with configurable TTL
- **Role-based Access**: Three-tier role system (client, driver, admin) with route-level protection
- **JWT Integration**: Token-based authentication for API endpoints

### Real-time Features
- **WebSocket Server**: Custom WebSocket implementation for ride status updates
- **Live Chat**: Real-time messaging system between drivers and clients
- **Ride Matching**: Live broadcasting of new ride requests to available drivers
- **Status Updates**: Real-time driver availability and ride progress tracking

### File Management
- **Storage Provider**: Google Cloud Storage with Replit sidecar integration
- **Upload System**: Uppy-based file upload with dashboard interface
- **Access Control**: Custom ACL policy system for secure document sharing
- **Document Types**: Support for driver verification documents (licenses, technical passports)

### Multilingual Support
- **Languages**: Romanian (default), Russian, and English
- **Implementation**: Custom hook-based translation system with persistent language preferences
- **Content**: Comprehensive translations for all user-facing text

## External Dependencies

### Database & Storage
- **PostgreSQL**: Primary database via Neon serverless PostgreSQL
- **Google Cloud Storage**: File storage and management
- **Drizzle Kit**: Database migrations and schema management

### Authentication
- **Replit Auth**: OpenID Connect authentication provider
- **Passport.js**: Authentication middleware for Express

### Real-time Communication
- **WebSocket (ws)**: WebSocket server implementation
- **Socket connections**: Custom WebSocket message broadcasting system

### File Upload & Processing
- **Uppy**: Modern file uploader with dashboard interface
- **@uppy/aws-s3**: S3-compatible upload integration
- **Google Cloud Storage SDK**: Cloud storage management

### Frontend Libraries
- **React Query**: Server state management and caching
- **Radix UI**: Accessible component primitives
- **Tailwind CSS**: Utility-first styling framework
- **Lucide React**: Icon library

### Development Tools
- **Vite**: Build tool and development server
- **TypeScript**: Static type checking
- **ESBuild**: Fast JavaScript bundler for production builds